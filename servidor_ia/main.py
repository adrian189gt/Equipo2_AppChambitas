"""
Servidor de IA de Chambitas (FastAPI + Ollama con Qwen).

    App (celular/emulador)  ->  este servidor (uvicorn, puerto 8000)  ->  Ollama (Qwen, puerto 11434)

Como prenderlo:
    pip install -r requirements.txt
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload

Documentacion automatica:  http://localhost:8000/docs

El asistente trabaja en 3 pasos, asi un modelo chico no se inventa trabajadores:
    1. La IA ENTIENDE el problema (y la foto si hay): que oficio necesita y si urge.
    2. El servidor FILTRA a los trabajadores cercanos que mando la app (ya ordenados por el ranking).
    3. La IA REDACTA un consejo y el mensaje de WhatsApp; los datos (km, estrellas, precio) los pone el servidor.
"""
import json
import os
import unicodedata

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

OLLAMA = os.getenv("OLLAMA_URL", "http://localhost:11434")
MODELO = os.getenv("OLLAMA_MODELO")  # si no se pone, usa el primer Qwen instalado

app = FastAPI(title="Chambitas IA", description="Asistente con IA para encontrar trabajadores de oficio en Oaxaca.")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ---------------------------------------------------------------- Oficios y palabras clave
OFICIOS = {
    "plomeria": ("Plomería", ["fuga", "agua", "llave", "tuberia", "tinaco", "bomba", "drenaje", "baño", "gotea", "calentador", "destapar", "coladera"]),
    "electricidad": ("Electricidad", ["luz", "corto", "apagon", "cable", "contacto", "foco", "chispas", "pastilla", "medidor"]),
    "impermeabilizacion": ("Impermeabilización", ["gotera", "techo", "azotea", "filtra", "lluvia", "humedad", "se mete el agua"]),
    "albanileria": ("Albañilería", ["muro", "pared", "cemento", "losa", "ladrillo", "construir", "barda", "piso", "obra"]),
    "carpinteria": ("Carpintería", ["closet", "madera", "mueble", "puerta", "repisa", "librero"]),
    "pintura": ("Pintura", ["pintar", "pintura", "fachada", "resane", "texturizado"]),
    "herreria": ("Herrería", ["porton", "reja", "soldar", "soldadura", "proteccion", "barandal"]),
    "cerrajeria": ("Cerrajería", ["chapa", "llave perdida", "cerradura", "candado", "me quede afuera"]),
    "jardineria": ("Jardinería", ["jardin", "pasto", "podar", "arbol", "planta", "maleza"]),
    "limpieza": ("Limpieza", ["limpieza", "limpiar", "aseo", "trapear", "sucio"]),
    "mudanzas": ("Mudanzas y fletes", ["mudanza", "flete", "camioneta", "mover mis cosas", "transportar"]),
    "cocina": ("Cocina y banquetes", ["comida", "banquete", "mole", "fiesta", "cocinar", "bautizo", "boda", "taquiza"]),
    "costura": ("Costura", ["coser", "costura", "vestido", "ropa", "bordado", "dobladillo"]),
    "mecanica": ("Mecánica", ["carro", "coche", "motor", "frenos", "afinacion", "bateria", "llanta"]),
    "cuidados": ("Cuidado de personas", ["cuidar", "abuelo", "abuela", "enfermo", "niños", "adulto mayor"]),
    "computo": ("Cómputo y redes", ["computadora", "laptop", "internet", "wifi", "impresora", "virus"]),
}


def normalizar(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def pista_por_palabras(texto: str) -> str | None:
    """Pista rapida por palabras clave, para ayudar al modelo chico."""
    t = normalizar(texto)
    for slug, (_, palabras) in OFICIOS.items():
        if any(normalizar(p) in t for p in palabras):
            return slug
    return None


# ---------------------------------------------------------------- Lo que manda la app
class Trabajador(BaseModel):
    id: str
    nombre: str
    oficios: list[str]
    descripcion: str = ""
    distanciaKm: float
    puntaje: float = 0
    calificacion: float
    numResenas: int
    precioDesde: float | None = None
    disponibleHoy: bool = False


class Turno(BaseModel):
    role: str
    content: str


class Foto(BaseModel):
    base64: str
    tipo: str = "image/jpeg"


class Pregunta(BaseModel):
    texto: str = ""
    historial: list[Turno] = []
    foto: Foto | None = None
    cercanos: list[Trabajador] = []


class Respuesta(BaseModel):
    mensaje: str
    oficio: str | None = None
    trabajador_id: str | None = None
    mensaje_whatsapp: str | None = None
    pasos: list[str] = []


# ---------------------------------------------------------------- Ollama
async def elegir_modelo(cliente: httpx.AsyncClient) -> str:
    global MODELO
    if MODELO:
        return MODELO
    r = await cliente.get(f"{OLLAMA}/api/tags")
    nombres = [m["name"] for m in r.json().get("models", [])]
    # Preferimos un Qwen de chat (no el "coder", que es para programar) y de los nuevos (qwen3).
    qwens = sorted((n for n in nombres if "qwen" in n), key=lambda n: ("coder" in n, "qwen3" not in n))
    MODELO = qwens[0] if qwens else (nombres[0] if nombres else None)
    if not MODELO:
        raise HTTPException(500, "Ollama no tiene modelos. Corre: ollama pull qwen3.5:2b")
    return MODELO


async def preguntar_json(cliente: httpx.AsyncClient, sistema: str, mensajes: list[dict], forma: dict) -> dict:
    """Le pregunta a Qwen y le exige contestar JSON con la forma que le damos."""
    r = await cliente.post(f"{OLLAMA}/api/chat", json={
        "model": await elegir_modelo(cliente),
        "stream": False,
        "think": False,  # sin "pensar en voz alta": contesta mas rapido
        "options": {"temperature": 0.3},
        "format": forma,
        "messages": [{"role": "system", "content": sistema}, *mensajes],
    })
    r.raise_for_status()
    return json.loads(r.json()["message"]["content"])


# ---------------------------------------------------------------- Rutas
@app.get("/")
async def estado():
    """Para revisar que el servidor y Ollama esten prendidos."""
    async with httpx.AsyncClient(timeout=10) as cliente:
        try:
            return {"servidor": "ok", "ollama": OLLAMA, "modelo": await elegir_modelo(cliente)}
        except httpx.HTTPError:
            return {"servidor": "ok", "ollama": "NO RESPONDE: abre Ollama"}


@app.post("/chat", response_model=Respuesta)
async def chat(p: Pregunta):
    pasos: list[str] = []
    nuevo = {"role": "user", "content": p.texto or "¿Qué ves en la foto y a quién llamo?"}
    if p.foto:
        nuevo["images"] = [p.foto.base64]
    charla = [t.model_dump() for t in p.historial[-6:]] + [nuevo]

    async with httpx.AsyncClient(timeout=180) as cliente:
        try:
            # --- Paso 1: entender
            pista = pista_por_palabras(p.texto)
            catalogo = "\n".join(f"- {slug}: {nombre}, {', '.join(pal[:6])}" for slug, (nombre, pal) in OFICIOS.items())
            entendido = await preguntar_json(cliente, f"""Eres el asistente de Chambitas, app de Oaxaca para encontrar trabajadores de oficio.
Lee lo que dice la persona (y la foto si hay) y decide qué oficio necesita.
Oficios y ejemplos de lo que cubre cada uno:
{catalogo}
{f'Pista: por las palabras parece "{pista}", úsalo si tiene sentido.' if pista else ''}
Si no necesita ningún oficio (saluda, pregunta otra cosa), usa "ninguno" y contéstale en "respuesta" en español, corto y amable.
"problema": el problema en 3 a 6 palabras. Responde en JSON.""", charla, {
                "type": "object",
                "properties": {
                    "oficio": {"type": "string", "enum": [*OFICIOS, "ninguno"]},
                    "urgencia": {"type": "string", "enum": ["hoy", "esta_semana", "sin_prisa"]},
                    "problema": {"type": "string"},
                    "respuesta": {"type": "string"},
                },
                "required": ["oficio", "urgencia", "problema", "respuesta"],
            })

            oficio = entendido.get("oficio")
            if oficio not in OFICIOS:
                return Respuesta(mensaje=entendido.get("respuesta") or "¡Aquí ando! Cuéntame qué se descompuso en tu casa.", pasos=pasos)
            nombre_oficio = OFICIOS[oficio][0]
            pasos.append(f"Entendí: {entendido.get('problema', '')} → {nombre_oficio}")

            # --- Paso 2: filtrar (la app ya los mando ordenados por el ranking)
            mejores = [t for t in p.cercanos if oficio in t.oficios]
            if entendido.get("urgencia") == "hoy":
                mejores.sort(key=lambda t: (not t.disponibleHoy, -t.puntaje))
            mejores = mejores[:3]
            if not mejores:
                pasos.append("Busqué cerca de ti: nadie disponible")
                return Respuesta(mensaje=f"Ahorita no tengo a nadie de {nombre_oficio.lower()} cerca de ti 😕 Prueba ver el mapa.", oficio=oficio, pasos=pasos)
            pasos.append(f"Encontré {len(mejores)} de {nombre_oficio.lower()} cerca")

            lista = "\n".join(
                f"{i + 1}. id={t.id} · {t.nombre} · ★{t.calificacion} ({t.numResenas} reseñas) · a {t.distanciaKm:.1f} km · "
                f"desde ${t.precioDesde or '?'} · {'disponible hoy' if t.disponibleHoy else 'agenda abierta'} · {t.descripcion}"
                for i, t in enumerate(mejores)
            )

            # --- Paso 3: redactar consejo y mensaje de WhatsApp
            final = await preguntar_json(cliente, f"""Eres el asistente de Chambitas (Oaxaca). Trabajadores reales cerca, ya ordenados (el 1 es el mejor):
{lista}
Responde en JSON y en español:
- "trabajador_id": el id del que recomiendas (normalmente el 1).
- "consejo": UNA frase corta con un consejo práctico para la persona mientras llega el trabajador.
- "mensaje_whatsapp": lo que la persona le escribiría al trabajador, presentándose y explicando el problema, en 1 o 2 frases.""",
                [{"role": "user", "content": f"Mi problema: {entendido.get('problema', '')}. {p.texto}"}], {
                "type": "object",
                "properties": {
                    "trabajador_id": {"type": "string", "enum": [t.id for t in mejores]},
                    "consejo": {"type": "string"},
                    "mensaje_whatsapp": {"type": "string"},
                },
                "required": ["trabajador_id", "consejo", "mensaje_whatsapp"],
            })
            pasos.append("Elegí al mejor para ti")
        except httpx.ConnectError:
            raise HTTPException(503, "Ollama no responde. Ábrelo en la laptop.")

    t = next((x for x in mejores if x.id == final.get("trabajador_id")), mejores[0])
    precio = f" y cobra desde ${t.precioDesde:.0f}" if t.precioDesde else ""
    hoy = ". Puede hoy mismo" if t.disponibleHoy else ""
    mensaje = (f"Te recomiendo a {t.nombre}: está a {t.distanciaKm:.1f} km, tiene ★ {t.calificacion} "
               f"con {t.numResenas} reseñas{precio}{hoy}. {final.get('consejo', '')}")
    print(f"[chat] '{p.texto}' -> {oficio} -> {t.nombre}")
    return Respuesta(mensaje=mensaje, oficio=oficio, trabajador_id=t.id, mensaje_whatsapp=final.get("mensaje_whatsapp"), pasos=pasos)
