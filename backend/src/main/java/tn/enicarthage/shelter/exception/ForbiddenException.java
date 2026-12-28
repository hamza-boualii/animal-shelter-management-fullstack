package tn.enicarthage.shelter.exception;

/**
 * Raised when an authenticated internal caller is not permitted to perform the
 * requested operation. Mapped to HTTP 403 by the router.
 */
public class ForbiddenException extends RuntimeException {

    public ForbiddenException(String message) {
        super(message);
    }
}
