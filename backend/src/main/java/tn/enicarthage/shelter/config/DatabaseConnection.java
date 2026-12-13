package tn.enicarthage.shelter.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Arrays;

public final class DatabaseConnection {

    private static final String DEFAULT_HOST = "localhost";
    private static final int DEFAULT_PORT = 3306;
    private static final String DEFAULT_DATABASE = "shelter";
    private static final String DEFAULT_USER = "root";
    private static final String DEFAULT_PASSWORD = "";

    private static final String HOST_ENV = "SHELTER_DB_HOST";
    private static final String HOST_PROPERTY = "shelter.db.host";
    private static final String PORT_ENV = "SHELTER_DB_PORT";
    private static final String PORT_PROPERTY = "shelter.db.port";
    private static final String NAME_ENV = "SHELTER_DB_NAME";
    private static final String NAME_PROPERTY = "shelter.db.name";
    private static final String USER_ENV = "SHELTER_DB_USER";
    private static final String USER_PROPERTY = "shelter.db.user";
    private static final String PASSWORD_ENV = "SHELTER_DB_PASSWORD";
    private static final String PASSWORD_PROPERTY = "shelter.db.password";
    private static final String ALLOW_DESTRUCTIVE_PROPERTY = "shelter.database.allowDestructive";
    private static final String DESTRUCTIVE_FLAG = "--allow-destructive";
    private static final String APPLICATION_DATABASE = "shelter";
    private static final String DATABASE_SCRIPT_NAME = "database.sql";

    private static final String OPTIONS =
            "?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true"
                    + "&allowMultiQueries=true&connectTimeout=5000&socketTimeout=5000";

    private DatabaseConnection() {
    }

    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(url(), user(), password());
    }

    public static String getDatabaseName() {
        return read(NAME_ENV, NAME_PROPERTY, DEFAULT_DATABASE);
    }

    public static boolean isDatabaseNameExplicitlyConfigured() {
        return explicit(NAME_ENV, NAME_PROPERTY);
    }

    public static void main(String[] args) {
        boolean allowDestructive = Arrays.asList(args).contains(DESTRUCTIVE_FLAG)
                || Boolean.parseBoolean(System.getProperty(ALLOW_DESTRUCTIVE_PROPERTY, "false"));

        if (!allowDestructive) {
            System.err.println("Initialisation destructive refusee. "
                    + "Ajoutez --allow-destructive pour recreer explicitement la base shelter.");
            System.exit(2);
        }

        if (!APPLICATION_DATABASE.equals(getDatabaseName())) {
            System.err.println("Initialisation destructive refusee : la base cible doit etre exactement "
                    + APPLICATION_DATABASE + ". Base configuree : " + getDatabaseName());
            System.exit(2);
        }

        Path databaseScript = resolveApplicationScript();
        if (!Files.isRegularFile(databaseScript)) {
            System.err.println("Script SQL introuvable : " + databaseScript.toAbsolutePath());
            System.exit(1);
        }

        try {
            initializeDatabase(Files.readString(databaseScript, StandardCharsets.UTF_8));
            System.out.println("Base " + APPLICATION_DATABASE + " et tables creees avec succes.");
        } catch (IOException | SQLException e) {
            System.err.println("Erreur d'initialisation de la base : " + e.getMessage());
            System.exit(1);
        }
    }

    private static Path resolveApplicationScript() {
        Path workingDir = Paths.get("").toAbsolutePath();
        Path fromWorkingDir = findDatabaseScript(workingDir);
        if (fromWorkingDir != null) {
            return fromWorkingDir;
        }

        try {
            Path codeSource = Paths.get(DatabaseConnection.class.getProtectionDomain()
                    .getCodeSource().getLocation().toURI());
            Path fromCodeSource = findDatabaseScript(codeSource.toAbsolutePath());
            if (fromCodeSource != null) {
                return fromCodeSource;
            }
        } catch (Exception ignored) {
        }

        return workingDir.resolve("database").resolve(DATABASE_SCRIPT_NAME);
    }

    private static Path findDatabaseScript(Path start) {
        for (Path dir = start; dir != null; dir = dir.getParent()) {
            Path candidate = dir.resolve("database").resolve(DATABASE_SCRIPT_NAME);
            if (Files.isRegularFile(candidate)) {
                return candidate;
            }
        }
        return null;
    }

    private static void initializeDatabase(String databaseSql) throws SQLException {
        try (Connection connection = DriverManager.getConnection(serverUrl(), user(), password());
             Statement statement = connection.createStatement()) {
            String database = "`" + APPLICATION_DATABASE.replace("`", "``") + "`";
            statement.executeUpdate("CREATE DATABASE IF NOT EXISTS " + database
                    + " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            statement.execute("USE " + database);
            statement.execute(databaseSql);
        }
    }

    private static String url() {
        return "jdbc:mysql://" + host() + ":" + port() + "/" + getDatabaseName() + OPTIONS;
    }

    private static String serverUrl() {
        return "jdbc:mysql://" + host() + ":" + port() + "/" + OPTIONS;
    }

    private static String host() {
        return read(HOST_ENV, HOST_PROPERTY, DEFAULT_HOST);
    }

    private static int port() {
        String value = read(PORT_ENV, PORT_PROPERTY, String.valueOf(DEFAULT_PORT));
        try {
            int parsed = Integer.parseInt(value);
            return parsed > 0 && parsed <= 65535 ? parsed : DEFAULT_PORT;
        } catch (NumberFormatException e) {
            return DEFAULT_PORT;
        }
    }

    private static String user() {
        return read(USER_ENV, USER_PROPERTY, DEFAULT_USER);
    }

    private static String password() {
        return read(PASSWORD_ENV, PASSWORD_PROPERTY, DEFAULT_PASSWORD);
    }

    private static String read(String env, String property, String fallback) {
        String value = System.getenv(env);
        if (value == null || value.isBlank()) {
            value = System.getProperty(property);
        }
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private static boolean explicit(String env, String property) {
        String envValue = System.getenv(env);
        if (envValue != null && !envValue.isBlank()) {
            return true;
        }
        String propertyValue = System.getProperty(property);
        return propertyValue != null && !propertyValue.isBlank();
    }
}
