package com.wso2.superapimanager.client.dto;

import lombok.Data;
import java.util.List;

@Data
public class ApiListResponse {
    private int count;
    private List<ApiSummary> list;

    @Data
    public static class ApiSummary {
        private String id;
        private String name;
        private String version;
        private String context;
        private String lifeCycleStatus;
        private String throttlingPolicy;
        private String type;
    }
}
