from backend.data import DAILY_WATER_PER_PERSON


def calculate_scarcity(villages):

    results = []

    for village in villages:

        required_water = (
            village["population"]
            * DAILY_WATER_PER_PERSON
        )

        shortage = max(
            0,
            required_water
            - village["available_water"]
        )

        shortage_percentage = (
            shortage / required_water
        ) * 100 if required_water > 0 else 0

        if shortage_percentage >= 60:
            status = "CRITICAL"

        elif shortage_percentage >= 40:
            status = "HIGH"

        elif shortage_percentage > 0:
            status = "MODERATE"

        else:
            status = "SAFE"

        results.append({
            **village,
            "required_water": required_water,
            "shortage": shortage,
            "shortage_percentage": round(
                shortage_percentage, 2
            ),
            "status": status
        })

    results.sort(
        key=lambda village: (
            village["priority"],
            -village["shortage_percentage"]
        )
    )

    return results