from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import database
from routers import flights, airports, countries, aircrafts, airlines

app = FastAPI(lifespan=database.lifespan)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",  # Vite default dev server
        "http://localhost:3000",   # React default dev server
        "http://localhost:5174",  # Vite alternative port
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods (GET, POST, PUT, DELETE, etc.)
    allow_headers=["*"],  # Allows all headers
)

app.include_router(flights.router)
app.include_router(airports.router)
app.include_router(airports.runway_router)
app.include_router(countries.router)
app.include_router(aircrafts.router)
app.include_router(airlines.router)


@app.get("/")
def root():
    return {"response": "Hello World"}
