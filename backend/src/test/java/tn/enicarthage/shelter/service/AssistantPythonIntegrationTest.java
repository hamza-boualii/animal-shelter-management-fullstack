package tn.enicarthage.shelter.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import tn.enicarthage.shelter.dto.AssistantChatRequest;
import tn.enicarthage.shelter.dto.AssistantChatResponse;
import tn.enicarthage.shelter.dto.AssistantMessage;
import tn.enicarthage.shelter.model.Personnel;

/**
 * Opt-in live check against a running Python AI service.
 *
 * Enable with RAFIQ_PYTHON_INTEGRATION=1, RAFIQ_INTERNAL_JWT_SECRET set to
 * the same value used by Python, RAFIQ_RETRIEVAL_JWT_SECRET set for Java, and
 * PYTHON_AI_URL pointing at the service.
 * The regular unit suite skips this class.
 */
@EnabledIfEnvironmentVariable(named = "RAFIQ_PYTHON_INTEGRATION", matches = "1")
public class AssistantPythonIntegrationTest {

    @Test
    void pythonAcceptsTheJavaAssertionAndReturnsThePublicResponse() {
        AssistantChatRequest request = new AssistantChatRequest();
        request.setMessages(List.of(new AssistantMessage("user", "Bonjour Rafiq")));

        Personnel personnel = new Personnel();
        personnel.setId(1);

        AssistantChatResponse response = new AssistantService().discuter(request, personnel);

        assertFalse(response.getContenu().isBlank());
        assertFalse(response.getModele().isBlank());
    }

    @Test
    void directPythonChatWithoutAssertionIsRejected() throws Exception {
        String baseUrl = System.getenv().getOrDefault("PYTHON_AI_URL", "http://127.0.0.1:8000");
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/chat"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(
                        "{\"messages\":[{\"role\":\"user\",\"content\":\"Bonjour\"}]}",
                        StandardCharsets.UTF_8))
                .build();

        HttpResponse<String> response = HttpClient.newHttpClient().send(request,
                HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));

        assertEquals(401, response.statusCode());
        assertFalse(response.body().contains("RAFIQ_INTERNAL_JWT_SECRET"));
    }
}
