package com.wso2.superapimanager.service;

import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.repository.ApiInfoRepository;
import com.wso2.superapimanager.repository.EnvironmentRepository;
import com.wso2.superapimanager.repository.SyncLogRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Map;

@Service
public class EnvironmentService {

    /** Maps APIM version label to Publisher REST API version */
    private static final Map<String, String> APIM_VERSION_MAP = Map.ofEntries(
            Map.entry("4.0.0", "v2"),
            Map.entry("4.1.0", "v3"),
            Map.entry("4.2.0", "v4"),
            Map.entry("4.3.0", "v4"),
            Map.entry("4.4.0", "v4"),
            Map.entry("4.5.0", "v4"),
            Map.entry("4.6.0", "v4"),
            Map.entry("4.7.0", "v4")
    );

    private final EnvironmentRepository environmentRepository;
    private final ApiInfoRepository apiInfoRepository;
    private final SyncLogRepository syncLogRepository;

    public EnvironmentService(EnvironmentRepository environmentRepository,
                              ApiInfoRepository apiInfoRepository,
                              SyncLogRepository syncLogRepository) {
        this.environmentRepository = environmentRepository;
        this.apiInfoRepository = apiInfoRepository;
        this.syncLogRepository = syncLogRepository;
    }

    public List<Environment> findAll() {
        return environmentRepository.findAll();
    }

    public Environment findById(Long id) {
        return environmentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Environment not found: " + id));
    }

    public Environment findActive() {
        return environmentRepository.findByActiveTrue()
                .orElseThrow(() -> new RuntimeException("No active environment configured"));
    }

    @Transactional
    public Environment save(Environment env) {
        if (env.getApimVersion() != null && !env.getApimVersion().isBlank()) {
            String apiVer = APIM_VERSION_MAP.getOrDefault(env.getApimVersion(), "v4");
            env.setApiVersion(apiVer);
        }
        // Auto-activate when creating the first environment or when none is active yet
        boolean isCreate = env.getId() == null;
        if (isCreate && environmentRepository.findByActiveTrue().isEmpty()) {
            env.setActive(true);
        }
        return environmentRepository.save(env);
    }

    @Transactional
    public Environment setActive(Long id) {
        environmentRepository.deactivateAll();
        Environment env = findById(id);
        env.setActive(true);
        return environmentRepository.save(env);
    }

    @Transactional
    public void delete(Long id) {
        Environment env = findById(id);
        apiInfoRepository.deleteByEnvironment(env);
        syncLogRepository.deleteByEnvironment(env);
        environmentRepository.delete(env);
    }

    public List<String> supportedApimVersions() {
        return List.of("4.0.0", "4.1.0", "4.2.0", "4.3.0", "4.4.0", "4.5.0", "4.6.0", "4.7.0");
    }
}
