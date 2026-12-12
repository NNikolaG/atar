from atar_analysis.cases import Expected, load_cases


def test_committed_cases_are_valid():
    """Slučajevi u cases/ imaju izvor, ispravan prozor i jedinstven id (proverava load_cases)."""
    cases = load_cases()
    assert cases
    assert {c.expected for c in cases} == {Expected.CHANGE, Expected.NO_CHANGE}
    for c in cases:
        if c.geometry is not None:
            assert c.geometry.is_valid, c.id
            minx, miny, maxx, maxy = c.geometry.bounds
            assert minx >= 18.8 and maxx <= 23.1, c.id
            assert miny >= 42.2 and maxy <= 46.3, c.id
