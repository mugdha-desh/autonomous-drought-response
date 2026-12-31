from copy import deepcopy
from threading import RLock

from backend.data import villages, tankers


scenario_villages = deepcopy(villages)
scenario_tankers = deepcopy(tankers)

lock = RLock()


def get_villages():
    with lock:
        return deepcopy(scenario_villages)


def get_tankers():
    with lock:
        return deepcopy(scenario_tankers)


def update_village(village_id, changes):
    with lock:
        for village in scenario_villages:
            if village["id"] == village_id:
                village["population"] = changes.population
                village["available_water"] = changes.available_water
                village["priority"] = changes.priority
                return deepcopy(village)

    return None


def update_tanker(tanker_id, changes):
    with lock:
        for tanker in scenario_tankers:
            if tanker["id"] == tanker_id:
                tanker["capacity"] = changes.capacity
                tanker["available"] = changes.available
                return deepcopy(tanker)

    return None


def reset_scenario():
    with lock:
        scenario_villages[:] = deepcopy(villages)
        scenario_tankers[:] = deepcopy(tankers)

        return {
            "message": "Original scenario restored",
            "villages": deepcopy(scenario_villages),
            "tankers": deepcopy(scenario_tankers)
        }