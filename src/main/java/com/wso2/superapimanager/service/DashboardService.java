package com.wso2.superapimanager.service;

import com.wso2.superapimanager.model.ApiInfo;
import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.model.GatewayDeployment;
import com.wso2.superapimanager.repository.ApiInfoRepository;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private final ApiInfoRepository apiInfoRepository;

    public DashboardService(ApiInfoRepository apiInfoRepository) {
        this.apiInfoRepository = apiInfoRepository;
    }

    public record LabelCount(String label, long count) {}

    public record SharedEndpointEntry(String endpoint, long count, List<String> apiNames) {}

    public record MultiGatewayTypeEntry(
            String name, String version, String context, String status,
            List<String> gateways) {}

    public List<MultiGatewayTypeEntry> apisDeployedInMultipleGateways(Environment env) {
        return apiInfoRepository.findApisDeployedInMultipleGateways(env).stream()
                .map(a -> {
                    List<String> names = a.getDeployments() == null ? List.of() :
                            a.getDeployments().stream()
                                    .map(GatewayDeployment::getGatewayName)
                                    .filter(n -> n != null && !n.isBlank())
                                    .distinct().sorted().collect(Collectors.toList());
                    return new MultiGatewayTypeEntry(a.getName(), a.getVersion(),
                            a.getContext(), a.getLifeCycleStatus(), names);
                })
                .collect(Collectors.toList());
    }

    /** APIs deployed per gateway */
    public List<LabelCount> apisByGateway(Environment env) {
        return apiInfoRepository.countApisByGateway(env).stream()
                .map(row -> new LabelCount((String) row[0], (Long) row[1]))
                .collect(Collectors.toList());
    }

    /** APIs grouped by lifecycle state */
    public List<LabelCount> apisByLifecycleStatus(Environment env) {
        return apiInfoRepository.countApisByLifecycleStatus(env).stream()
                .map(row -> new LabelCount((String) row[0], (Long) row[1]))
                .collect(Collectors.toList());
    }

    /** Number of versions per API name */
    public List<LabelCount> versionCountByApiName(Environment env) {
        return apiInfoRepository.countVersionsByApiName(env).stream()
                .map(row -> new LabelCount((String) row[0], (Long) row[1]))
                .collect(Collectors.toList());
    }

    /** Endpoints shared by more than one API */
    public List<SharedEndpointEntry> sharedEndpoints(Environment env) {
        return apiInfoRepository.findSharedEndpoints(env).stream()
                .map(row -> {
                    String endpoint = (String) row[0];
                    long count = (Long) row[1];
                    List<String> names = apiInfoRepository
                            .findByEnvironmentAndProductionEndpoint(env, endpoint)
                            .stream()
                            .map(a -> a.getName() + " v" + a.getVersion())
                            .collect(Collectors.toList());
                    return new SharedEndpointEntry(endpoint, count, names);
                })
                .collect(Collectors.toList());
    }

    public Map<String, Object> summary(Environment env) {
        List<ApiInfo> all = apiInfoRepository.findByEnvironment(env);
        long deployed = all.stream().filter(a -> a.getDeployments() != null && !a.getDeployments().isEmpty()).count();
        long retired = all.stream().filter(a -> "RETIRED".equalsIgnoreCase(a.getLifeCycleStatus())).count();
        long deprecated = all.stream().filter(a -> "DEPRECATED".equalsIgnoreCase(a.getLifeCycleStatus())).count();
        long multiGatewayType = apiInfoRepository.findApisDeployedInMultipleGateways(env).size();
        return Map.of(
                "totalApis", all.size(),
                "deployedApis", deployed,
                "retiredApis", retired,
                "deprecatedApis", deprecated,
                "multiGatewayTypeApis", multiGatewayType
        );
    }
}
