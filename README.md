# ✈️ FlightLog

FlightLog is a specialized web application designed for tracking and managing flight data. By leveraging MobilityDB, it provides advanced capabilities for handling spatio-temporal flight trajectories, allowing for efficient storage and querying of moving object data.

## 🚀 Features

- Flight Trajectory Tracking: Store and visualize complex flight paths using spatio-temporal data types.

- FastAPI Backend: High-performance asynchronous API for managing flight logs.

- Modern Frontend: Interactive user interface for viewing and entering flight information.

## 🛠️ Tech Stack:

- Backend: FastAPI (Python)

- Frontend: Node.js (React)

- Database: MobilityDB (PostgreSQL + PostGIS extension)

- Alembic for database migrations


## 🏁 Getting Started

Follow these steps to get the project up and running on your local machine.

1. Prerequisites

    Docker and Docker Compose installed.

    Python 3.9+ installed.

    Node.js & npm installed.

2. Database Setup (MobilityDB)

    The database runs in a Docker container. Start it using the provided docker-compose.yml file:
    Bash

    Navigate to the project root and use

    `docker-compose up -d`

    This will pull the MobilityDB image and initialize the database on the default port (usually 5432 or as specified in your compose file).

3. Backend Setup (FastAPI)

    Navigate to the backend directory:

    `cd backend`

    Create and activate a virtual environment:

    `python -m venv venv`

    `source venv/bin/activate`
    (on Windows: `venv\Scripts\activate`)

    Install dependencies:

    `pip install -r requirements.txt`

    Run the server using Uvicorn:

    `uvicorn main:app --reload`

    The backend will be available at http://localhost:8000. You can view the API documentation at http://localhost:8000/docs.

4. Frontend Setup

    Navigate to the frontend directory:

    `cd ../frontend`

    Install dependencies:

    npm install

    Start the development server:

    `npm run dev` 

    The frontend will typically be available at http://localhost:5173.

# 📂 Project Structure

```flightlog/
├── flight_app_backend/            # FastAPI application
│   ├── setup/                     # Dictionary data loading
│   └── main.py                    # Entry point
│   └── requirements.tx            # Environment specification
│   └── models.py                  # SQL data models
│   └── schemas.py                 # Pydantic reponse schemas
├── flight_app_frontend/           # Frontend application files
├── alembic/                       # Alembic migration history
├── alembic.ini                    # Alembic configuration file
├── docker-compose.yml             # MobilityDB configuration
├── backup.sql                     # MobilityDB table structure
└── README.md
