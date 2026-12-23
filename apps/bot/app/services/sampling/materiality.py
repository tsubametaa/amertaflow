from ...schemas.sampling import MaterialityInput


def resolve_materiality(materiality: MaterialityInput) -> dict[str, float]:
    """Return validated OM, PM and clearly trivial thresholds."""
    return materiality.resolve_thresholds()
