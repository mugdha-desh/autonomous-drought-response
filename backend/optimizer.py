from ortools.sat.python import cp_model


def optimize_allocation(villages, tankers):

    model = cp_model.CpModel()

    assignments = {}
    deliveries = {}

    # Create decision variables
    for t, tanker in enumerate(tankers):

        for v, village in enumerate(villages):

            assignments[t, v] = model.NewBoolVar(
                f"assign_{t}_{v}"
            )

            deliveries[t, v] = model.NewIntVar(
                0,
                tanker["capacity"],
                f"delivery_{t}_{v}"
            )

            model.Add(
                deliveries[t, v]
                <= tanker["capacity"]
                * assignments[t, v]
            )

    # Constraint 1: One village per tanker
    for t, tanker in enumerate(tankers):

        model.Add(
            sum(
                assignments[t, v]
                for v in range(len(villages))
            ) <= 1
        )

        if not tanker["available"]:

            model.Add(
                sum(
                    assignments[t, v]
                    for v in range(len(villages))
                ) == 0
            )

    # Constraint 2: No excess water delivery
    for v, village in enumerate(villages):

        model.Add(
            sum(
                deliveries[t, v]
                for t in range(len(tankers))
            ) <= village["shortage"]
        )

    # Objective: Reduce priority-weighted shortage
    # while minimizing travel distance

    benefit = sum(
        (4 - village["priority"])
        * deliveries[t, v]
        for t in range(len(tankers))
        for v, village in enumerate(villages)
    )

    travel_cost = sum(
        village["distance_km"]
        * assignments[t, v]
        for t in range(len(tankers))
        for v, village in enumerate(villages)
    )

    model.Maximize(
        benefit * 100 - travel_cost
    )

    # Solve the mathematical model
    solver = cp_model.CpSolver()

    solver.parameters.max_time_in_seconds = 5

    status = solver.Solve(model)

    if status not in (
        cp_model.OPTIMAL,
        cp_model.FEASIBLE
    ):

        return {
            "status": "NO_FEASIBLE_SOLUTION",
            "allocations": []
        }

    allocations = []

    for t, tanker in enumerate(tankers):

        for v, village in enumerate(villages):

            if solver.Value(assignments[t, v]):

                allocations.append({

                    "tanker_id": tanker["id"],

                    "village_id": village["id"],

                    "village_name": village["name"],

                    "water_allocated": solver.Value(
                        deliveries[t, v]
                    ),

                    "distance_km": village[
                        "distance_km"
                    ],

                    "priority": village["priority"]
                })

    total_allocated = sum(
        item["water_allocated"]
        for item in allocations
    )

    total_shortage = sum(
        village["shortage"]
        for village in villages
    )

    return {

        "status": solver.StatusName(status),

        "allocations": allocations,

        "total_shortage": total_shortage,

        "total_allocated": total_allocated,

        "remaining_shortage": (
            total_shortage - total_allocated
        )
    }