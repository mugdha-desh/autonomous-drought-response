# Autonomous Drought Response

Disruption-aware resource allocation and operational decision support for drinking water scarcity.

---

## Overview

Autonomous Drought Response is a full-stack operational decision-support system designed to assist rural drinking water management under conditions of resource scarcity.

The system translates settlement-level water requirements, resource availability, operational priorities and fleet constraints into actionable allocation recommendations. When operational conditions change, the allocation can be recalculated without rebuilding the scenario manually.

Rather than functioning as a conventional monitoring dashboard, the application connects water scarcity assessment with mathematical optimization, interactive resource management, disruption simulation and human review.

The objective is to move beyond passive visibility toward responsive, explainable and resource-aware operational planning.

## Problem

During periods of severe water scarcity, water-supply authorities must coordinate limited resources across multiple settlements with different populations, existing water availability, geographical distances and operational priorities.

The problem becomes increasingly difficult when:

- Available tanker capacity is significantly lower than total demand.
- Some settlements require more urgent intervention than others.
- Existing water availability changes unexpectedly.
- Tankers become unavailable because of breakdowns or operational restrictions.
- Allocation decisions must be reviewed and justified.
- Revised plans must be generated quickly without violating resource constraints.

A dashboard can identify shortages, but identifying a shortage does not determine how scarce resources should be distributed.

This project addresses the operational decision-making layer between shortage detection and resource allocation.

## Solution

The application combines an interactive command interface with a deterministic optimization engine.

Operational data is converted into measurable water deficits, evaluated against fleet constraints and processed through a constraint programming model. The resulting allocation is presented alongside settlement information, resource utilization and disruption consequences.

The system supports a closed-loop planning workflow:

```text
Operational inputs
        ↓
Water scarcity assessment
        ↓
Priority and resource evaluation
        ↓
Constraint-based optimization
        ↓
Allocation recommendation
        ↓
Operational disruption or scenario change
        ↓
Recalculated allocation
        ↓
Human review
```

The application is designed to assist responsible human operators rather than replace their authority.

## Core Capabilities

### 01. Operational Command Centre

A consolidated interface provides visibility into the current water-supply scenario.

The dashboard brings together:

- District-wide water deficit
- Settlement-level shortage severity
- Available tanker resources
- Allocation recommendations
- Optimization status
- Resource utilization
- Operational priorities

Instead of navigating disconnected datasets, operators can assess demand and allocation outcomes within a single workspace.

### 02. Dynamic Settlement Management

Settlement parameters can be modified directly through the interface.

Supported inputs include:

- Population
- Available drinking water
- Operational priority

Each update is transmitted to the Python backend. The scarcity calculation and allocation engine then operate on the updated scenario.

This allows the application to function as an interactive planning environment rather than a fixed-data demonstration.

### 03. Water Scarcity Intelligence

The scarcity assessment module calculates the daily water requirement and unmet demand for every settlement.

Required water is calculated as:

```text
Required water = Population × Daily planning reference
```

Unmet demand is calculated as:

```text
Water deficit = max(0, Required water − Available water)
```

Shortage percentage is calculated as:

```text
Shortage percentage = Water deficit / Required water × 100
```

The prototype uses a daily planning reference of 55 litres per person. This is a planning assumption, not an automatic emergency entitlement.

Settlements are classified into four operational categories:

| Classification | Calculated shortage |
|---|---:|
| Critical | 60% or above |
| High | 40% to below 60% |
| Moderate | Above 0% to below 40% |
| Safe | 0% |

These classifications provide a consistent basis for interpreting settlement-level scarcity.

### 04. Constraint-Based Allocation Engine

The allocation engine is powered by Google OR-Tools CP-SAT, a constraint programming solver designed to handle discrete decision variables and operational restrictions.

The model determines how available tanker capacity should be assigned while respecting settlement requirements and fleet limitations.

The optimization objective is:

```text
Maximize:

100 × Priority-weighted delivered water
− Travel distance cost
```

The model incorporates the following constraints:

| Constraint | Purpose |
|---|---|
| Tanker capacity | Prevents allocation beyond vehicle capacity |
| Tanker availability | Excludes unavailable vehicles |
| Settlement deficit | Prevents over-allocation beyond unmet demand |
| Operational priority | Assigns greater objective weight to higher-priority settlements |
| Travel distance | Discourages unnecessary travel |
| Single assignment | Limits each tanker to one settlement per planning run |

Decision variables represent tanker-to-settlement assignments and the quantity of water allocated through each assignment.

The solver produces a feasible or optimal recommendation when a solution is available.

This provides a mathematically defined allocation process rather than relying on arbitrary manual distribution or unrestricted language-model output.

### 05. Interactive Fleet Management

The fleet management interface allows operational resources to be modified independently of settlement demand.

Supported changes include:

- Tanker capacity
- Tanker availability
- Temporary operational restrictions

Changes are sent to the backend and reflected in subsequent allocation recommendations.

This makes it possible to explore alternative resource configurations without modifying the underlying source code.

### 06. Disruption Simulation and Replanning

The disruption simulation module evaluates the operational consequences of tanker breakdowns.

When a tanker is selected for simulation, the system:

1. Reads the current settlement and fleet scenario.
2. Generates the original allocation.
3. Creates a temporary modified fleet scenario.
4. Removes the affected tanker from available resources.
5. Reruns the optimization model.
6. Compares original and revised allocation outcomes.

The simulation exposes:

- Lost delivery capacity
- Revised water allocation
- Remaining unmet demand
- Updated tanker assignments
- Changes in resource availability

The disruption is evaluated without permanently removing the tanker from the underlying scenario.

This separation between operational state and temporary simulation state allows controlled what-if analysis.

### 07. Operational Copilot

The application includes a lightweight, rule-based operational assistant designed to make the system more accessible.

The assistant supports explanations related to:

- Settlement water scarcity
- Resource allocation
- Tanker capacity
- Disruption consequences
- System functionality

The current implementation prioritizes predictable responses using application context and predefined logic. It is not presented as a generative AI agent.

### 08. Human Decision Layer

Allocation recommendations are presented as decision-support outputs rather than automatically authorized dispatch instructions.

The interface supports:

- Reviewing recommendations
- Entering operational remarks
- Recording approval decisions
- Recording rejection decisions

Decision records are currently maintained within the active application session.

This establishes a human-in-the-loop interaction model while preserving the distinction between simulated planning and real-world execution.

---

## System Architecture

```text
┌──────────────────────────────────────────┐
│             Presentation Layer           │
│                                          │
│         React · TypeScript · Vite         │
│       Interactive Operational Interface   │
│       Recharts · Responsive Dashboard     │
└────────────────────┬─────────────────────┘
                     │
                  REST API
                     │
┌────────────────────▼─────────────────────┐
│              Application Layer           │
│                                          │
│               Python FastAPI             │
│          Pydantic Request Validation     │
└───────┬────────────┬────────────┬────────┘
        │            │            │
        ▼            ▼            ▼
  ┌──────────┐ ┌──────────┐ ┌───────────┐
  │ Scenario │ │ Scarcity │ │Disruption │
  │Management│ │Assessment│ │Simulation │
  └────┬─────┘ └────┬─────┘ └─────┬─────┘
       │            │              │
       └────────────┼──────────────┘
                    │
┌───────────────────▼──────────────────────┐
│             Optimization Layer           │
│                                          │
│          Google OR-Tools CP-SAT          │
│     Assignment and Allocation Model      │
│          Operational Constraints         │
└───────────────────┬──────────────────────┘
                    │
┌───────────────────▼──────────────────────┐
│             Decision Support Layer       │
│                                          │
│       Allocation · Comparison · Review   │
│            Human Decision Support        │
└──────────────────────────────────────────┘
```

## Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React | Interactive application |
| Language | TypeScript | Typed frontend development |
| Build system | Vite | Development and frontend bundling |
| Visualization | Recharts | Operational data visualization |
| Interface | CSS, Lucide React | Responsive design and icons |
| Backend | Python | Business and computational logic |
| API framework | FastAPI | REST endpoints |
| Validation | Pydantic | Structured request validation |
| Optimization | Google OR-Tools CP-SAT | Constraint-based allocation |
| Data processing | Pandas, NumPy | Numerical and data processing dependencies |
| Scenario storage | In-memory Python structures | Interactive prototype state |
| API documentation | OpenAPI, Swagger UI | Endpoint exploration |

## Engineering Design

### Deterministic computation

Scarcity calculations and resource allocation are handled using explicit mathematical logic. Numerical decisions are not delegated to probabilistic text generation.

### Separation of responsibilities

The backend separates scenario management, scarcity calculation, optimization and disruption simulation into dedicated modules.

### Interactive state management

Settlement and fleet changes are submitted through structured API requests, allowing frontend interactions to modify backend scenario state.

### Temporary disruption modeling

Breakdown simulations use a modified copy of the fleet scenario, allowing alternative outcomes to be evaluated without permanently changing the original scenario.

### Human oversight

Recommendations remain subject to human review. The system does not execute physical dispatch operations.

### Modular extensibility

The existing architecture provides a foundation for introducing additional operational constraints, persistent storage, real-world data integrations and authenticated workflows.

---

## Demonstration Scenario

The application includes a synthetic five-settlement scenario designed to demonstrate resource scarcity, dynamic allocation and disruption-aware replanning.

### Baseline

| Operational metric | Value |
|---|---:|
| Settlements | 5 |
| Total water deficit | 182,500 L |
| Tankers | 3 |
| Available fleet capacity | 28,000 L |
| Allocated water | 28,000 L |
| Remaining water deficit | 154,500 L |

The baseline scenario illustrates a situation in which total demand substantially exceeds available delivery capacity.

### Scenario 1: Water availability decreases

Available water in Village A is reduced from 15,000 L to 5,000 L.

| Metric | Before | After |
|---|---:|---:|
| Village A deficit | 29,000 L | 39,000 L |
| Total water deficit | 182,500 L | 192,500 L |

The system updates the settlement scarcity calculation and refreshes the allocation scenario.

### Scenario 2: Fleet capacity increases

The capacity of tanker T01 is increased from 10,000 L to 12,000 L.

| Metric | Before | After |
|---|---:|---:|
| T01 capacity | 10,000 L | 12,000 L |
| Total fleet capacity | 28,000 L | 30,000 L |
| Allocated water | 28,000 L | 30,000 L |

This demonstrates how resource configuration changes can be evaluated interactively.

### Scenario 3: Tanker breakdown

Tanker T01 is temporarily removed from the updated scenario.

| Metric | Before breakdown | After breakdown |
|---|---:|---:|
| Available fleet capacity | 30,000 L | 18,000 L |
| Allocated water | 30,000 L | 18,000 L |
| Remaining deficit | 162,500 L | 174,500 L |

The breakdown reduces deliverable capacity by 12,000 L and increases the remaining water deficit by the same amount.

These results describe the synthetic prototype scenario. Individual tanker-to-settlement assignments may vary between equally optimal solutions.

## Interactive Demonstration Workflow

The recommended workflow for exploring the application is:

1. Open the Overview page and inspect baseline scarcity.
2. Open Settlement Management.
3. Reduce Village A available water to 5,000 L.
4. Update the scenario.
5. Observe the recalculated district-wide deficit.
6. Open Tanker Allocation.
7. Increase T01 capacity to 12,000 L.
8. Observe the refreshed allocation recommendation.
9. Open Crisis Simulation.
10. Simulate T01 breakdown.
11. Compare the original and revised allocation.
12. Open the Operations Copilot.
13. Explore operational explanations.
14. Review and record a decision.

The workflow demonstrates the connection between user interaction, backend state changes, mathematical optimization and operational review.

---

## Project Structure

```text
drought-response/
│
├── backend/
│   ├── main.py
│   ├── data.py
│   ├── scenario.py
│   ├── scarcity.py
│   ├── optimizer.py
│   └── simulation.py
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── index.css
│   │   ├── scenario.css
│   │   ├── fleet.css
│   │   └── main.tsx
│   ├── package.json
│   └── Vite configuration files
│
├── requirements.txt
├── .gitignore
└── README.md
```

## Backend Modules

| Module | Responsibility |
|---|---|
| `main.py` | API endpoints, validation models and application configuration |
| `data.py` | Baseline settlement and fleet data |
| `scenario.py` | Editable scenario state and reset functionality |
| `scarcity.py` | Demand calculation, deficit assessment and severity classification |
| `optimizer.py` | CP-SAT allocation model and solution generation |
| `simulation.py` | Temporary disruption scenarios and allocation comparison |

## API Reference

| Method | Endpoint | Responsibility |
|---|---|---|
| GET | `/` | Application status |
| GET | `/health` | Backend health information |
| GET | `/villages` | Retrieve settlement data |
| GET | `/tankers` | Retrieve fleet data |
| GET | `/scarcity` | Calculate current water scarcity |
| GET | `/optimize` | Generate allocation recommendation |
| PUT | `/scenario/villages/{village_id}` | Update settlement parameters |
| PUT | `/scenario/tankers/{tanker_id}` | Update fleet parameters |
| POST | `/scenario/reset` | Restore baseline scenario |
| GET | `/simulate/{tanker_id}` | Simulate tanker breakdown |

Interactive API documentation is available at:

```text
http://127.0.0.1:8000/docs
```

## Installation

### Prerequisites

- Python 3.11 or compatible
- Node.js and npm
- Git
- Modern web browser

### Clone the repository

```bash
git clone <repository-url>
cd autonomous-drought-response
```

### Backend setup

Create a Python virtual environment:

```bash
python3 -m venv backend/.venv
```

Activate the environment on macOS or Linux:

```bash
source backend/.venv/bin/activate
```

Activate the environment on Windows:

```bash
backend\.venv\Scripts\activate
```

Install backend dependencies:

```bash
pip install -r requirements.txt
```

Start the backend from the project root:

```bash
python -m uvicorn backend.main:app --reload
```

Backend URL:

```text
http://127.0.0.1:8000
```

### Frontend setup

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

Both development servers must remain active while using the application.

## Evaluation Opportunities

The current prototype provides a foundation for structured comparison against alternative allocation strategies.

Potential evaluation metrics include:

| Metric | Measurement |
|---|---|
| Total unmet demand | Litres of demand remaining after allocation |
| Allocation efficiency | Delivered water relative to available fleet capacity |
| Priority coverage | Proportion of higher-priority demand addressed |
| Resource utilization | Used tanker capacity relative to available capacity |
| Travel cost | Approximate distance associated with assignments |
| Disruption impact | Allocation loss following resource unavailability |
| Replanning time | Time required to generate a revised allocation |
| Constraint compliance | Number of violated allocation constraints |

Potential comparison baselines include:

- First-come-first-served allocation
- Equal distribution
- Distance-first allocation
- Priority-first allocation without mathematical optimization

These are proposed evaluation methods, not completed benchmark claims.

## Current Scope

The application is a functional prototype with the following boundaries:

- Settlement and fleet data is synthetic.
- Scenario state is maintained in memory.
- Backend restarts may restore baseline data.
- The current solver supports one settlement assignment per tanker per planning run.
- Travel distances are simplified.
- Water-source limits are not fully modeled.
- Driver shifts and delivery time windows are not included.
- The operational copilot is rule-based.
- Human decisions are maintained within the active session.
- The application does not authorize or execute real-world tanker dispatch.
- Field deployment and operational validation have not been performed.

## Future Development

| Capability | Intended extension |
|---|---|
| Multi-trip scheduling | Multiple deliveries per tanker and planning horizon |
| Road-network integration | Realistic travel distances and route durations |
| Source constraints | Water-source capacity and replenishment availability |
| Delivery windows | Time-sensitive operational scheduling |
| Fairness modeling | Configurable minimum coverage and deprivation constraints |
| Persistent storage | Database-backed scenarios and historical records |
| Authentication | Role-based access for authorized operators |
| Auditability | Persistent decision history and scenario versioning |
| Data reliability | Freshness checks, validation and uncertainty handling |
| Operational intelligence | Context-aware natural-language explanations |
| Dispatch integration | Controlled integration with authorized execution systems |

---

## Project Objective

The central objective of Autonomous Drought Response is to demonstrate how interactive scenario management and mathematical optimization can transform fragmented operational information into structured, reviewable resource allocation decisions.

The system focuses on the relationship between scarcity, limited capacity and changing operational conditions.

It is not intended to claim verified real-world savings or autonomous public-resource dispatch. Its purpose is to establish a functional engineering foundation for disruption-aware drinking water planning, measurable allocation strategies and responsible human decision support.
