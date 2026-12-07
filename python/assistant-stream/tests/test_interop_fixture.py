import pytest

from tests.generate_interop_fixture import FIXTURES, encode_fixture


@pytest.mark.anyio
@pytest.mark.parametrize(("path", "encoder_type"), FIXTURES)
async def test_encoder_matches_committed_fixture(path, encoder_type):
    assert await encode_fixture(path, encoder_type()) == path.read_bytes()
