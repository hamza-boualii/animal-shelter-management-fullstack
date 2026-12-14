package tn.enicarthage.shelter;

import com.sun.net.httpserver.HttpServer;

import tn.enicarthage.shelter.router.Router;

import java.io.IOException;
import java.net.InetSocketAddress;

public class ApiServer {

    private static final String BIND_ADDRESS_ENV = "SHELTER_BIND_ADDRESS";
    private static final String BIND_ADDRESS_PROPERTY = "shelter.bind.address";
    private static final String DEFAULT_BIND_ADDRESS = "127.0.0.1";

    private final HttpServer server;

    public ApiServer(int port) throws IOException {
        Router router = new Router();
        this.server = HttpServer.create(new InetSocketAddress(bindAddress(), port), 0);
        this.server.createContext("/", router::dispatcher);
        this.server.setExecutor(null);
    }

    public void demarrer() {
        server.start();
    }

    public void arreter() {
        server.stop(0);
    }

    private static String bindAddress() {
        String value = System.getenv(BIND_ADDRESS_ENV);
        if (value == null || value.isBlank()) {
            value = System.getProperty(BIND_ADDRESS_PROPERTY);
        }
        return value == null || value.isBlank() ? DEFAULT_BIND_ADDRESS : value.trim();
    }
}
