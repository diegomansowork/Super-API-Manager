package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.service.DashboardService;
import com.wso2.superapimanager.service.EnvironmentService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;
    private final EnvironmentService environmentService;

    public DashboardController(DashboardService dashboardService, EnvironmentService environmentService) {
        this.dashboardService = dashboardService;
        this.environmentService = environmentService;
    }

    @GetMapping("/summary")
    public Map<String, Object> summary() {
        return dashboardService.summary(activeEnv());
    }

    @GetMapping("/apis-by-gateway")
    public List<DashboardService.LabelCount> apisByGateway() {
        return dashboardService.apisByGateway(activeEnv());
    }

    @GetMapping("/apis-by-lifecycle")
    public List<DashboardService.LabelCount> apisByLifecycle() {
        return dashboardService.apisByLifecycleStatus(activeEnv());
    }

    @GetMapping("/versions-by-api")
    public List<DashboardService.LabelCount> versionsByApi() {
        return dashboardService.versionCountByApiName(activeEnv());
    }

    @GetMapping("/shared-endpoints")
    public List<DashboardService.SharedEndpointEntry> sharedEndpoints() {
        return dashboardService.sharedEndpoints(activeEnv());
    }

    @GetMapping("/multi-gateway-type")
    public List<DashboardService.MultiGatewayTypeEntry> multiGatewayType() {
        return dashboardService.apisDeployedInMultipleGateways(activeEnv());
    }

    private Environment activeEnv() {
        return environmentService.findActive();
    }
}
