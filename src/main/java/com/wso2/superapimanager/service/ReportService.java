package com.wso2.superapimanager.service;

import com.wso2.superapimanager.model.ApiInfo;
import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.model.GatewayDeployment;
import com.wso2.superapimanager.repository.ApiInfoRepository;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class ReportService {

    private final ApiInfoRepository repo;

    public ReportService(ApiInfoRepository repo) {
        this.repo = repo;
    }

    // ── Shared DTOs ───────────────────────────────────────────────────────────

    public record ApiItem(String name, String context, String version, String status) {
        static ApiItem from(ApiInfo a) {
            return new ApiItem(a.getName(), a.getContext(), a.getVersion(), a.getLifeCycleStatus());
        }
    }

    // ── Report 1: APIs deployed in more than one gateway type ─────────────────

    public record MultiGatewayTypeRow(String name, String context, String version,
                                      String status, List<String> gateways) {}

    public List<MultiGatewayTypeRow> reportMultiGatewayType(Environment env) {
        return repo.findApisDeployedInMultipleGateways(env).stream()
                .map(a -> {
                    List<String> names = a.getDeployments() == null ? List.of() :
                            a.getDeployments().stream()
                                    .map(GatewayDeployment::getGatewayName)
                                    .filter(n -> n != null && !n.isBlank())
                                    .distinct().sorted().collect(Collectors.toList());
                    return new MultiGatewayTypeRow(
                            a.getName(), a.getContext(), a.getVersion(),
                            a.getLifeCycleStatus(), names);
                })
                .collect(Collectors.toList());
    }

    // ── Report 2: APIs sharing the same endpoint ──────────────────────────────

    public enum SharedEndpointMode { ALL, SAME_VERSION, NON_PUBLISHED }

    public record SharedEndpointGroup(String endpoint, List<ApiItem> apis) {}

    public List<SharedEndpointGroup> reportSharedEndpoints(Environment env, SharedEndpointMode mode) {
        // Build endpoint → List<ApiInfo> map
        Map<String, List<ApiInfo>> byEndpoint = repo.findByEnvironment(env).stream()
                .filter(a -> a.getProductionEndpoint() != null && !a.getProductionEndpoint().isBlank())
                .collect(Collectors.groupingBy(ApiInfo::getProductionEndpoint));

        return byEndpoint.entrySet().stream()
                .filter(e -> e.getValue().size() > 1)
                .filter(e -> switch (mode) {
                    case ALL -> true;
                    case SAME_VERSION -> {
                        // All APIs in group share the same version string
                        long distinctVersions = e.getValue().stream()
                                .map(ApiInfo::getVersion).distinct().count();
                        yield distinctVersions == 1;
                    }
                    case NON_PUBLISHED -> e.getValue().stream()
                            .anyMatch(a -> !"PUBLISHED".equalsIgnoreCase(a.getLifeCycleStatus()));
                })
                .sorted(Comparator.comparingInt((Map.Entry<String, List<ApiInfo>> e) -> e.getValue().size()).reversed())
                .map(e -> new SharedEndpointGroup(
                        e.getKey(),
                        e.getValue().stream().map(ApiItem::from).collect(Collectors.toList())))
                .collect(Collectors.toList());
    }

    // ── Report 3: APIs with more than 2 versions ──────────────────────────────

    public record MultiVersionGroup(String apiName, List<ApiItem> versions) {}

    public List<MultiVersionGroup> reportMultiVersion(Environment env) {
        List<ApiInfo> candidates = repo.findApisWithMoreThanNVersions(env, 2);

        return candidates.stream()
                .collect(Collectors.groupingBy(ApiInfo::getName))
                .entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> {
                    List<ApiItem> versions = e.getValue().stream()
                            .sorted(Comparator.comparing(ApiInfo::getVersion))
                            .map(ApiItem::from)
                            .collect(Collectors.toList());
                    return new MultiVersionGroup(e.getKey(), versions);
                })
                .collect(Collectors.toList());
    }
}
