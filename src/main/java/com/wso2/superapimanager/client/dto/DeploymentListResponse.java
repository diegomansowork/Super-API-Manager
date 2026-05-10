package com.wso2.superapimanager.client.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;
import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class DeploymentListResponse {
    private int count;
    private List<DeploymentEntry> list;

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class DeploymentEntry {
        private String name;
        private String displayOnDevportal;
        private String gatewayType;
        private String vhost;
    }
}
