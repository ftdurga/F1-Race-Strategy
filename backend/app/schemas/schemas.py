from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    circuit_id: str
    compound: str
    tyre_age: float = Field(ge=0, le=80)
    lap_number: int = Field(ge=1, le=100)
    track_temp_c: float
    air_temp_c: float
    is_raining: bool = False


class PredictResponse(BaseModel):
    predicted_lap_seconds: float
    note: str