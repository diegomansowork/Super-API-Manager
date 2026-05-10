package com.wso2.superapimanager.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.wso2.superapimanager.client.dto.DcrRequest;
import com.wso2.superapimanager.client.dto.DcrResponse;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.time.Duration;
import java.util.Map;

@Slf4j
@Service
public class DcrService {

    private static final String DCR_PATH = "/client-registration/v0.17/register";
    private static final String CLIENT_NAME = "super-api-manager";

    private final SslContextFactory sslContextFactory;

    public DcrService(SslContextFactory sslContextFactory) {
        this.sslContextFactory = sslContextFactory;
    }

    public DcrResponse register(DcrRequest req) {
        if (req.adminUsername() == null || req.adminUsername().isBlank()) {
            throw new IllegalArgumentException("Admin username is required");
        }
        if (req.adminPassword() == null || req.adminPassword().isBlank()) {
            throw new IllegalArgumentException("Admin password is required");
        }

        String url = "https://" + req.host() + ":" + req.port() + DCR_PATH;
        WebClient client = buildWebClient(req.sslVerificationDisabled());

        Map<String, Object> body = Map.of(
                "clientName", CLIENT_NAME,
                "owner", req.adminUsername(),
                "grantType", "client_credentials password refresh_token",
                "saasApp", true
        );

        try {
            DcrApiResponse response = client.post()
                    .uri(url)
                    .contentType(MediaType.APPLICATION_JSON)
                    .headers(h -> h.setBasicAuth(req.adminUsername(), req.adminPassword()))
                    .bodyValue(body)
                    .retrieve()
                    .bodyToMono(DcrApiResponse.class)
                    .block(Duration.ofSeconds(30));

            if (response == null || response.getClientId() == null) {
                throw new RuntimeException("Empty response from DCR endpoint");
            }
            log.info("DCR registration successful for client: {}", response.getClientName());
            return new DcrResponse(response.getClientId(), response.getClientSecret(), response.getClientName());

        } catch (WebClientResponseException e) {
            String respBody = e.getResponseBodyAsString();
            log.warn("DCR registration failed (HTTP {}): {}", e.getStatusCode().value(), respBody);
            throw new RuntimeException(
                    "DCR registration failed (HTTP " + e.getStatusCode().value() + "): " + extractError(respBody, e.getMessage()),
                    e);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            log.warn("DCR connection error: {}", e.getMessage());
            throw new RuntimeException("Connection error: " + e.getMessage(), e);
        }
    }

    private String extractError(String body, String fallback) {
        if (body == null || body.isBlank()) return fallback;
        if (body.contains("\"description\"")) {
            int start = body.indexOf("\"description\"") + 15;
            int end = body.indexOf('"', start + 1);
            if (end > start) return body.substring(start, end);
        }
        return body.length() > 200 ? body.substring(0, 200) + "…" : body;
    }

    private WebClient buildWebClient(boolean sslDisabled) {
        return WebClient.builder()
                .clientConnector(new ReactorClientHttpConnector(
                        sslContextFactory.buildHttpClient(sslDisabled)))
                .build();
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    private static class DcrApiResponse {
        @JsonProperty("clientId")
        private String clientId;
        @JsonProperty("clientSecret")
        private String clientSecret;
        @JsonProperty("clientName")
        private String clientName;
    }
}
