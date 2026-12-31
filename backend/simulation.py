from copy import deepcopy

from backend.scenario import get_villages, get_tankers
from backend.scarcity import calculate_scarcity
from backend.optimizer import optimize_allocation


def simulate_breakdown(tanker_id):
    current_villages = get_villages()
    current_tankers = get_tankers()

    updated_tankers = deepcopy(current_tankers)

    found = False

    for tanker in updated_tankers:
        if tanker["id"] == tanker_id:
            tanker["available"] = False
            found = True
            break

    if not found:
        return {
            "status": "ERROR",
            "message": "Tanker not found"
        }

    scarcity_results = calculate_scarcity(current_villages)

    original_plan = optimize_allocation(
        scarcity_results,
        current_tankers
    )

    updated_plan = optimize_allocation(
        scarcity_results,
        updated_tankers
    )

    lost_capacity = (
        original_plan["total_allocated"]
        - updated_plan["total_allocated"]
    )

    return {
        "event": "TANKER_BREAKDOWN",
        "affected_tanker": tanker_id,
        "message": (
            f"{tanker_id} unavailable. "
            "Allocation recalculated using the current scenario."
        ),
        "original_plan": original_plan,
        "updated_plan": updated_plan,
        "lost_delivery_capacity": lost_capacity
    }