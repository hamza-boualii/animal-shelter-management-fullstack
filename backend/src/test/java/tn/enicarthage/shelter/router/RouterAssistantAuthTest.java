package tn.enicarthage.shelter.router;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.sun.net.httpserver.HttpServer;

public class RouterAssistantAuthTest {

    private HttpServer server;

    @BeforeEach
    void startServer() throws IOException {
        Router router = new Router();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", router::dispatcher);
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    @Test
    void assistantChatWithoutPersonnelSessionIsRejectedBeforePython() throws Exception {
        HttpResponse<String> response = post("/assistant/chat",
                "{\"messages\":[{\"role\":\"user\",\"content\":\"Bonjour\"}]}", null);

        assertEquals(401, response.statusCode());
        assertTrue(response.body().contains("Authentification requise."));
    }

    @Test
    void assistantStatusWithoutPersonnelSessionIsRejected() throws Exception {
        HttpResponse<String> response = get("/assistant/status", null);

        assertEquals(401, response.statusCode());
        assertTrue(response.body().contains("Authentification requise."));
    }

    @Test
    void assistantChatRejectsNonBearerAuthorization() throws Exception {
        HttpResponse<String> response = post("/assistant/chat",
                "{\"messages\":[{\"role\":\"user\",\"content\":\"Bonjour\"}]}",
                "Basic abc");

        assertEquals(401, response.statusCode());
        assertTrue(response.body().contains("Authentification requise."));
    }

    private HttpResponse<String> post(String path, String body, String authorization)
            throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(uri(path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
        if (authorization != null) {
            builder.header("Authorization", authorization);
        }
        return HttpClient.newHttpClient().send(builder.build(),
                HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private HttpResponse<String> get(String path, String authorization) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder().uri(uri(path)).GET();
        if (authorization != null) {
            builder.header("Authorization", authorization);
        }
        return HttpClient.newHttpClient().send(builder.build(),
                HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + server.getAddress().getPort() + path);
    }
}
