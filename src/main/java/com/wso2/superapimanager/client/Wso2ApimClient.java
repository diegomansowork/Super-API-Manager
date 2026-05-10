package com.wso2.superapimanager.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.wso2.superapimanager.client.dto.ApiDetailResponse;
import com.wso2.superapimanager.client.dto.ApiListResponse;
import com.wso2.superapimanager.client.dto.DeploymentListResponse;
import com.wso2.superapimanager.client.dto.TokenResponse;
import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.model.SyncLog;
import com.wso2.superapimanager.repository.SyncLogRepository;
import com.wso2.superapimanager.service.SslContextFactory;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Component
public class Wso2ApimClient {

    private static final int PAGE_SIZE = 100;
    private final SyncLogRepository syncLogRepository;
    private final SslContextFactory sslContextFactory;

    public Wso2ApimClient(SyncLogRepository syncLogRepository, SslContextFactory sslContextFactory) {
        this.syncLogRepository = syncLogRepository;
        this.sslContextFactory = sslContextFactory;
    }

    public String obtainAccessToken(Environment env) {
        WebClient client = buildWebClient(env);
        String tokenUrl = "https://" + env.getHost() + ":" + env.getPort() + "/oauth2/token";

        boolean isPasswordGrant = "PASSWORD_GRANT".equalsIgnoreCase(env.getAuthType());

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("scope", "apim:api_view apim:api_manage apim:api_publish");

        if (isPasswordGrant) {
            if (env.getAdminUsername() == null || env.getAdminUsername().isBlank()) {
                throw new RuntimeException("Admin username is required for Password Grant authentication");
            }
            if (env.getAdminPassword() == null || env.getAdminPassword().isBlank()) {
                throw new RuntimeException("Admin password is required for Password Grant authentication");
            }
            form.add("grant_type", "password");
            form.add("username", env.getAdminUsername());
            form.add("password", env.getAdminPassword());
        } else {
            form.add("grant_type", "client_credentials");
        }

        String authLabel = isPasswordGrant ? "Password Grant (user: " + env.getAdminUsername() + ")" : "Client Credentials";
        long start = System.currentTimeMillis();
        try {
            TokenResponse response = client.post()
                    .uri(tokenUrl)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .headers(h -> h.setBasicAuth(env.getClientId(), env.getClientSecret()))
                    .body(BodyInserters.fromFormData(form))
                    .retrieve()
                    .bodyToMono(TokenResponse.class)
                    .block(Duration.ofSeconds(30));

            saveLog(env, "POST", tokenUrl, 200, "INFO",
                    "Access token obtained successfully [" + authLabel + "]", null, elapsed(start));
            return response != null ? response.getAccessToken() : null;
        } catch (WebClientResponseException e) {
            saveLog(env, "POST", tokenUrl, e.getStatusCode().value(), "ERROR",
                    "Failed to obtain access token [" + authLabel + "]: " + e.getMessage(),
                    e.getResponseBodyAsString(), elapsed(start));
            throw new RuntimeException("Authentication failed (HTTP " + e.getStatusCode().value() + "): " + e.getMessage(), e);
        } catch (Exception e) {
            String friendly = friendlyError(e);
            saveLog(env, "POST", tokenUrl, null, "ERROR",
                    "Connection error during auth [" + authLabel + "]: " + friendly, null, elapsed(start));
            throw new RuntimeException(friendly, e);
        }
    }

    public List<ApiListResponse.ApiSummary> fetchAllApis(Environment env, String accessToken) {
        WebClient client = buildWebClient(env);
        String baseUrl = publisherBaseUrl(env);
        List<ApiListResponse.ApiSummary> all = new ArrayList<>();
        int offset = 0;

        while (true) {
            String url = baseUrl + "/apis?limit=" + PAGE_SIZE + "&offset=" + offset;
            long start = System.currentTimeMillis();
            try {
                ApiListResponse response = client.get()
                        .uri(url)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .retrieve()
                        .bodyToMono(ApiListResponse.class)
                        .block(Duration.ofSeconds(60));

                saveLog(env, "GET", url, 200, "INFO",
                        "Fetched " + (response != null && response.getList() != null ? response.getList().size() : 0) + " APIs at offset " + offset,
                        null, elapsed(start));

                if (response == null || response.getList() == null || response.getList().isEmpty()) break;
                all.addAll(response.getList());
                if (response.getList().size() < PAGE_SIZE) break;
                offset += PAGE_SIZE;
            } catch (WebClientResponseException e) {
                saveLog(env, "GET", url, e.getStatusCode().value(), "ERROR",
                        "Failed to fetch APIs: " + e.getMessage(), e.getResponseBodyAsString(), elapsed(start));
                throw new RuntimeException("Failed to fetch APIs: " + e.getMessage(), e);
            }
        }
        return all;
    }

    public ApiDetailResponse fetchApiDetail(Environment env, String accessToken, String apiId) {
        WebClient client = buildWebClient(env);
        String url = publisherBaseUrl(env) + "/apis/" + apiId;
        long start = System.currentTimeMillis();
        try {
            ApiDetailResponse response = client.get()
                    .uri(url)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .bodyToMono(ApiDetailResponse.class)
                    .block(Duration.ofSeconds(30));

            saveLog(env, "GET", url, 200, "INFO", "Fetched detail for API: " + apiId, null, elapsed(start));
            return response;
        } catch (WebClientResponseException e) {
            saveLog(env, "GET", url, e.getStatusCode().value(), "ERROR",
                    "Failed to fetch API detail for " + apiId + ": " + e.getMessage(),
                    e.getResponseBodyAsString(), elapsed(start));
            throw new RuntimeException("Failed to fetch API " + apiId + ": " + e.getMessage(), e);
        }
    }

    public DeploymentListResponse fetchDeployments(Environment env, String accessToken, String apiId) {
        WebClient client = buildWebClient(env);
        String url = publisherBaseUrl(env) + "/apis/" + apiId + "/deployments";
        long start = System.currentTimeMillis();
        try {
            JsonNode node = client.get()
                    .uri(url)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .block(Duration.ofSeconds(30));

            DeploymentListResponse response = parseDeployments(node);
            saveLog(env, "GET", url, 200, "INFO",
                    "Fetched deployments for API: " + apiId + " (" + (response.getList() != null ? response.getList().size() : 0) + " gateways)",
                    null, elapsed(start));
            return response;
        } catch (WebClientResponseException e) {
            saveLog(env, "GET", url, e.getStatusCode().value(), "WARN",
                    "Failed to fetch deployments for " + apiId + ": " + e.getMessage(),
                    e.getResponseBodyAsString(), elapsed(start));
            return new DeploymentListResponse();
        }
    }

    /**
     * Some APIM versions return a raw array, others wrap it in {"count":N,"list":[...]}.
     * This method handles both formats.
     */
    private DeploymentListResponse parseDeployments(JsonNode node) {
        com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        DeploymentListResponse result = new DeploymentListResponse();
        if (node == null) return result;

        try {
            JsonNode arrayNode = node.isArray() ? node : node.path("list");
            if (!arrayNode.isMissingNode() && arrayNode.isArray()) {
                List<DeploymentListResponse.DeploymentEntry> entries = mapper.readerForListOf(DeploymentListResponse.DeploymentEntry.class).readValue(arrayNode);
                result.setList(entries);
                result.setCount(entries.size());
            }
        } catch (Exception e) {
            log.warn("Could not parse deployments response: {}", e.getMessage());
        }
        return result;
    }

    public String extractProductionEndpoint(ApiDetailResponse detail) {
        if (detail == null || detail.getEndpointConfig() == null) return null;
        JsonNode cfg = detail.getEndpointConfig();
        // Handle both string-encoded JSON and direct object
        if (cfg.isTextual()) {
            try {
                cfg = new com.fasterxml.jackson.databind.ObjectMapper().readTree(cfg.asText());
            } catch (Exception e) {
                return null;
            }
        }
        JsonNode prod = cfg.path("production_endpoints");
        if (prod.isMissingNode()) prod = cfg.path("production_endpoint");
        if (prod.isArray() && prod.size() > 0) prod = prod.get(0);
        if (!prod.isMissingNode()) {
            JsonNode url = prod.path("url");
            if (!url.isMissingNode()) return url.asText();
        }
        return null;
    }

    private String publisherBaseUrl(Environment env) {
        return "https://" + env.getHost() + ":" + env.getPort()
                + "/api/am/publisher/" + env.getApiVersion();
    }

    private WebClient buildWebClient(Environment env) {
        return WebClient.builder()
                .clientConnector(new ReactorClientHttpConnector(
                        sslContextFactory.buildHttpClient(env.isSslVerificationDisabled())))
                .build();
    }

    private void saveLog(Environment env, String method, String url, Integer status,
                         String level, String message, String responseBody, long durationMs) {
        SyncLog syncLog = new SyncLog();
        syncLog.setEnvironment(env);
        syncLog.setHttpMethod(method);
        syncLog.setUrl(url);
        syncLog.setStatusCode(status);
        syncLog.setLevel(level);
        syncLog.setMessage(message);
        syncLog.setResponseBody(responseBody != null && responseBody.length() > 9000
                ? responseBody.substring(0, 9000) + "...[truncated]" : responseBody);
        syncLog.setDurationMs(durationMs);
        syncLog.setTimestamp(LocalDateTime.now());
        syncLogRepository.save(syncLog);
    }

    private long elapsed(long start) {
        return System.currentTimeMillis() - start;
    }

    static String friendlyError(Throwable t) {
        Throwable cause = t;
        // Walk the cause chain looking for the most specific error
        for (int i = 0; i < 8 && cause != null; i++) {
            String cls = cause.getClass().getName();
            String msg = cause.getMessage() != null ? cause.getMessage() : "";

            if (cls.contains("HttpProxyConnectException")) {
                // "http, none, PROXY/IP:PORT => TARGET/IP:PORT, status: 502 Bad Gateway"
                String status = msg.contains("status:") ? msg.substring(msg.indexOf("status:") + 7).trim() : msg;
                String proxy = msg.contains("=>") ? msg.substring(0, msg.indexOf("=>")).replaceAll("http,\\s*none,\\s*", "").trim() : "proxy";
                return "Proxy tunnel failed (" + status + "): the proxy at " + proxy
                        + " could not reach the target. Use an internal proxy or connect via VPN.";
            }
            if (msg.contains("Network is unreachable") || msg.contains("ENETUNREACH")) {
                return "Network is unreachable: no route to the destination from this machine. "
                        + "Connect via VPN or configure an outbound proxy in Configuration.";
            }
            if (msg.contains("Connection refused") || msg.contains("ECONNREFUSED")) {
                return "Connection refused: the server is reachable but not listening on that port. Check host and port.";
            }
            if (msg.contains("Connection timed out") || msg.contains("ETIMEDOUT")) {
                return "Connection timed out: the server did not respond. Check host, port, and firewall rules.";
            }
            if (msg.contains("PKIX path") || msg.contains("unable to find valid certification path")) {
                return "SSL certificate error: the server's certificate is not trusted. "
                        + "Add the CA certificate in Configuration → Trusted Certificates, "
                        + "or enable 'Disable SSL verification' for this environment.";
            }
            if (msg.contains("handshake_failure") || msg.contains("SSLHandshakeException")) {
                return "SSL handshake failed: certificate or protocol mismatch. "
                        + "Add the CA certificate or enable 'Disable SSL verification'.";
            }
            cause = cause.getCause();
        }
        return t.getMessage() != null ? t.getMessage() : t.getClass().getSimpleName();
    }
}
