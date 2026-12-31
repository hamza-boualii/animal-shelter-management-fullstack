package tn.enicarthage.shelter;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;

public class LauncherScriptTest {

    @Test
    void launcherBuildsFreshJarAndAbortsBeforeStartingIfBuildFails() throws IOException {
        String script = Files.readString(repositoryRoot().resolve("start-rafiq.bat"),
                StandardCharsets.UTF_8);

        String buildCommand = "call mvn -q -DskipTests clean package";
        String buildFailureCheck = "if not \"%BACKEND_BUILD_EXIT%\"==\"0\"";
        String startCommand = "java -jar target\\shelter-1.0-SNAPSHOT.jar";

        int buildIndex = script.indexOf(buildCommand);
        int failureCheckIndex = script.indexOf(buildFailureCheck);
        int startIndex = script.indexOf(startCommand);

        assertTrue(buildIndex >= 0, "Le lanceur doit reconstruire le JAR.");
        assertTrue(failureCheckIndex > buildIndex,
                "Le code de sortie Maven doit etre verifie apres la compilation.");
        assertTrue(startIndex > failureCheckIndex,
                "Aucun ancien JAR ne doit etre lance si la compilation echoue.");
        assertTrue(script.contains("Backend build failed. Startup aborted"));
    }

    private static Path repositoryRoot() {
        for (Path path = Path.of("").toAbsolutePath(); path != null; path = path.getParent()) {
            if (Files.isRegularFile(path.resolve("start-rafiq.bat"))) {
                return path;
            }
        }
        throw new IllegalStateException("Repository root introuvable.");
    }
}
