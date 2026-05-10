package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.model.ApiInfo;
import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.model.GatewayDeployment;
import com.wso2.superapimanager.repository.ApiInfoRepository;
import com.wso2.superapimanager.service.EnvironmentService;
import jakarta.persistence.criteria.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/apis")
public class ApiController {

    private final ApiInfoRepository apiInfoRepository;
    private final EnvironmentService environmentService;

    public ApiController(ApiInfoRepository apiInfoRepository, EnvironmentService environmentService) {
        this.apiInfoRepository = apiInfoRepository;
        this.environmentService = environmentService;
    }

    @GetMapping
    public Page<ApiInfo> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String lifecycleStatus,
            @RequestParam(required = false) String gateway,
            @RequestParam(defaultValue = "name") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir) {

        Environment env = environmentService.findActive();

        Sort sort = Sort.by(
                sortDir.equalsIgnoreCase("desc") ? Sort.Direction.DESC : Sort.Direction.ASC,
                sanitizeSortField(sortBy)
        );
        Pageable pageable = PageRequest.of(page, Math.min(Math.max(size, 1), 100), sort);

        return apiInfoRepository.findAll(buildSpec(env, search, lifecycleStatus, gateway), pageable);
    }

    @GetMapping("/{id}")
    public ApiInfo get(@PathVariable Long id) {
        return apiInfoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("API not found: " + id));
    }

    @GetMapping("/filters/gateways")
    public List<String> availableGateways() {
        return apiInfoRepository.findDistinctGatewayNames(environmentService.findActive());
    }

    @GetMapping("/filters/lifecycle-statuses")
    public List<String> availableStatuses() {
        return apiInfoRepository.findDistinctLifecycleStatuses(environmentService.findActive());
    }

    private Specification<ApiInfo> buildSpec(Environment env, String search,
                                              String lifecycleStatus, String gateway) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("environment"), env));

            if (search != null && !search.isBlank()) {
                String like = "%" + search.toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), like),
                        cb.like(cb.lower(root.get("version")), like),
                        cb.like(cb.lower(root.get("context")), like),
                        cb.like(cb.lower(root.get("lifeCycleStatus")), like),
                        cb.like(cb.lower(root.get("throttlingPolicy")), like),
                        cb.like(cb.lower(root.get("productionEndpoint")), like)
                ));
            }

            if (lifecycleStatus != null && !lifecycleStatus.isBlank()) {
                predicates.add(cb.equal(root.get("lifeCycleStatus"), lifecycleStatus));
            }

            if (gateway != null && !gateway.isBlank()) {
                // Subquery avoids pagination+join issues with Hibernate
                Subquery<Long> sub = query.subquery(Long.class);
                Root<GatewayDeployment> gd = sub.from(GatewayDeployment.class);
                sub.select(gd.get("apiInfo").get("id"))
                        .where(cb.equal(gd.get("gatewayName"), gateway));
                predicates.add(root.get("id").in(sub));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private String sanitizeSortField(String field) {
        return switch (field) {
            case "name", "version", "context", "lifeCycleStatus",
                 "throttlingPolicy", "productionEndpoint", "syncedAt" -> field;
            default -> "name";
        };
    }
}
