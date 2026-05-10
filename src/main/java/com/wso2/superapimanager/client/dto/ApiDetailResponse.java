package com.wso2.superapimanager.client.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;
import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class ApiDetailResponse {
    private String id;
    private String name;
    private String version;
    private String context;
    private String lifeCycleStatus;
    private String throttlingPolicy;
    /** APIM 4.2+ uses apiThrottlingPolicy for the API-level rate-limiting tier */
    @com.fasterxml.jackson.annotation.JsonProperty("apiThrottlingPolicy")
    private String apiThrottlingPolicy;
    /** Raw JSON string or object containing endpoint configuration */
    private JsonNode endpointConfig;

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class EndpointEntry {
        private String url;
    }
}
