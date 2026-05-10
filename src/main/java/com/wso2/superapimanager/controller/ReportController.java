package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.service.EnvironmentService;
import com.wso2.superapimanager.service.ReportService;
import com.wso2.superapimanager.service.ReportService.SharedEndpointMode;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;
    private final EnvironmentService environmentService;

    public ReportController(ReportService reportService, EnvironmentService environmentService) {
        this.reportService = reportService;
        this.environmentService = environmentService;
    }

    @GetMapping("/multi-gateway-type")
    public List<ReportService.MultiGatewayTypeRow> multiGatewayType() {
        return reportService.reportMultiGatewayType(environmentService.findActive());
    }

    @GetMapping("/shared-endpoints")
    public List<ReportService.SharedEndpointGroup> sharedEndpoints(
            @RequestParam(defaultValue = "ALL") String mode) {
        SharedEndpointMode m = switch (mode.toUpperCase()) {
            case "SAME_VERSION" -> SharedEndpointMode.SAME_VERSION;
            case "NON_PUBLISHED" -> SharedEndpointMode.NON_PUBLISHED;
            default -> SharedEndpointMode.ALL;
        };
        return reportService.reportSharedEndpoints(environmentService.findActive(), m);
    }

    @GetMapping("/multi-version")
    public List<ReportService.MultiVersionGroup> multiVersion() {
        return reportService.reportMultiVersion(environmentService.findActive());
    }
}
