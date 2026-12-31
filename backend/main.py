from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.scenario import (
    get_villages,
    get_tankers,
    update_village,
    update_tanker,
    reset_scenario
)

from backend.scarcity import calculate_scarcity
from backend.optimizer import optimize_allocation
from backend.simulation import simulate_breakdown


app = FastAPI(
    title="Autonomous Drought Response",
    description="Interactive water allocation system",
    version="3.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


class VillageUpdate(BaseModel):
    population: int = Field(ge=1, le=100000)
    available_water: int = Field(
        ge=0,
        le=100000000
    )
    priority: int = Field(ge=1, le=3)


class TankerUpdate(BaseModel):
    capacity: int = Field(ge=1, le=50000)
    available: bool


@app.get("/")
def home():
    return {
        "status": "online",
        "message": "Drought Response Backend is working"
    }


@app.get("/health")
def health_check():
    return {
        "backend": "healthy",
        "scenario": "active",
        "optimizer": "Google OR-Tools",
        "database": "in-memory prototype",
        "ai_agents": "not initialized yet"
    }


@app.get("/villages")
def villages_endpoint():
    return get_villages()


@app.get("/tankers")
def tankers_endpoint():
    return get_tankers()


@app.get("/scarcity")
def scarcity_endpoint():
    results = calculate_scarcity(get_villages())

    total_shortage = sum(
        village["shortage"]
        for village in results
    )

    critical_villages = sum(
        1
        for village in results
        if village["status"] == "CRITICAL"
    )

    return {
        "total_villages": len(results),
        "critical_villages": critical_villages,
        "total_shortage_litres": total_shortage,
        "villages": results
    }


@app.get("/optimize")
def optimize_endpoint():
    scarcity_results = calculate_scarcity(
        get_villages()
    )

    return optimize_allocation(
        scarcity_results,
        get_tankers()
    )


@app.put("/scenario/villages/{village_id}")
def update_village_endpoint(
    village_id: str,
    changes: VillageUpdate
):
    updated = update_village(village_id, changes)

    if updated is None:
        raise HTTPException(
            status_code=404,
            detail="Village not found"
        )

    calculated = calculate_scarcity([updated])[0]

    return {
        "message": "Village updated successfully",
        "village": calculated
    }


@app.put("/scenario/tankers/{tanker_id}")
def update_tanker_endpoint(
    tanker_id: str,
    changes: TankerUpdate
):
    updated = update_tanker(tanker_id, changes)

    if updated is None:
        raise HTTPException(
            status_code=404,
            detail="Tanker not found"
        )

    return {
        "message": "Tanker updated successfully",
        "tanker": updated
    }


@app.post("/scenario/reset")
def reset_endpoint():
    return reset_scenario()


@app.get("/simulate/{tanker_id}")
def simulate_endpoint(tanker_id: str):
    return simulate_breakdown(tanker_id)