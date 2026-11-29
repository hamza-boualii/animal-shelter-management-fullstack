from fastapi import APIRouter, HTTPException, Request

from app.ollama_client import OllamaError
from app.schemas import ChatRequest, ChatResponse

router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, http_request: Request) -> ChatResponse:
    client = http_request.app.state.ollama_client
    try:
        response, model = await client.chat(
            message=request.message,
            history=request.history,
            model=request.model,
        )
        return ChatResponse(response=response, model=model)
    except OllamaError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
