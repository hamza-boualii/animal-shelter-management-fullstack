class ServiceError(Exception):
    """An error that can be returned to the Java backend as a stable envelope."""

    def __init__(self, status_code: int, code: str, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.code = code
        self.detail = detail
