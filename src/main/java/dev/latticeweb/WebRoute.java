package dev.latticeweb;

import java.io.IOException;
import java.lang.reflect.Field;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import pl.kuba6000.ae2webintegration.core.AE2Controller;
import pl.kuba6000.ae2webintegration.core.AE2Controller.RequestContext;
import pl.kuba6000.ae2webintegration.core.ae2request.sync.ISyncedRequest;
import pl.kuba6000.ae2webintegration.core.auth.AuthService;
import pl.kuba6000.ae2webintegration.core.identity.StableKey;

/**
 * {@code GET /lattice-api/grids/{gridKey}/cpus/{cpuKey}/tree} on AE2 Web Integration's own HTTP server.
 * <p>
 * The request is authenticated with AE2 Web Integration's sessions and runs on the server thread as one of its
 * own grid requests, so a user only sees trees of networks they are allowed to open.
 */
final class WebRoute implements HttpHandler {

    static final String PREFIX = "/lattice-api/";

    private static HttpServer registeredOn;
    private static boolean reflectionFailed;
    private static Field serverField;
    private static Method sendRequest;

    static synchronized void ensureRegistered() {
        if (reflectionFailed) return;
        try {
            if (serverField == null) {
                serverField = AE2Controller.class.getDeclaredField("server");
                serverField.setAccessible(true);
                sendRequest = AE2Controller.class.getDeclaredMethod("sendRequest", ISyncedRequest.class);
                sendRequest.setAccessible(true);
            }
            HttpServer server = (HttpServer) serverField.get(null);
            if (server == null || server == registeredOn) return;
            server.createContext(PREFIX, new WebRoute());
            registeredOn = server;
            LatticeWebMod.LOG.info("Lattice Web: tree route added to AE2 Web Integration ({})", PREFIX);
        } catch (ReflectiveOperationException | RuntimeException | LinkageError e) {
            reflectionFailed = true;
            LatticeWebMod.LOG.error("Lattice Web: this AE2 Web Integration version is not supported; the tree is off", e);
        }
    }

    static synchronized void forget() {
        registeredOn = null;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        try {
            String method = exchange.getRequestMethod();
            if (!method.equals("GET")) {
                exchange.getResponseHeaders().set("Allow", "GET");
                send(exchange, HttpURLConnection.HTTP_BAD_METHOD, error("METHOD_NOT_ALLOWED"));
                return;
            }
            if (AuthService.isRateLimited(exchange)) {
                send(exchange, 429, error("TOO_MANY_REQUESTS"));
                return;
            }
            // grids/{gridKey}/cpus/{cpuKey}/tree
            String[] parts = exchange.getRequestURI().getRawPath().substring(PREFIX.length()).split("/", -1);
            if (parts.length != 5 || !parts[0].equals("grids") || !parts[2].equals("cpus")
                    || !parts[4].equals("tree")) {
                send(exchange, HttpURLConnection.HTTP_NOT_FOUND, error("NOT_FOUND"));
                return;
            }
            StableKey gridKey;
            StableKey cpuKey;
            try {
                gridKey = StableKey.parse(parts[1]);
                cpuKey = StableKey.parse(parts[3]);
            } catch (RuntimeException e) {
                send(exchange, HttpURLConnection.HTTP_BAD_REQUEST, error("BAD_PARAM"));
                return;
            }
            if (gridKey == null || cpuKey == null) {
                send(exchange, HttpURLConnection.HTTP_BAD_REQUEST, error("BAD_PARAM"));
                return;
            }
            RequestContext credentials = AuthService.authenticate(exchange);
            if (credentials == null) {
                exchange.getResponseHeaders().set("WWW-Authenticate", "Bearer");
                send(exchange, HttpURLConnection.HTTP_UNAUTHORIZED, error("UNAUTHORIZED"));
                return;
            }
            RequestContext context = credentials.withInputs(credentials, Collections.emptyMap(), null);
            TreeRequest request = new TreeRequest(context, gridKey, cpuKey);
            try {
                sendRequest.invoke(null, request);
            } catch (InvocationTargetException e) {
                throw new IllegalStateException(e.getCause());
            }
            exchange.getResponseHeaders().set("Cache-Control", "no-store");
            request.getResponse().send(exchange);
        } catch (IOException e) {
            throw e;
        } catch (Exception e) {
            LatticeWebMod.LOG.error("Lattice Web: tree request failed", e);
            send(exchange, HttpURLConnection.HTTP_INTERNAL_ERROR, error("INTERNAL_ERROR"));
        }
    }

    private static String error(String status) {
        return "{\"status\":\"" + status + "\",\"data\":null}";
    }

    private static void send(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (var out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}
