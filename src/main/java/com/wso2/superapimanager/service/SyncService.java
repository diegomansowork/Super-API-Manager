package com.wso2.superapimanager.service;

import com.wso2.superapimanager.client.Wso2ApimClient;
import com.wso2.superapimanager.client.dto.ApiDetailResponse;
import com.wso2.superapimanager.client.dto.ApiListResponse;
import com.wso2.superapimanager.client.dto.DeploymentListResponse;
import com.wso2.superapimanager.model.ApiInfo;
import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.model.GatewayDeployment;
import com.wso2.superapimanager.model.SyncLog;
import com.wso2.superapimanager.repository.ApiInfoRepository;
import com.wso2.superapimanager.repository.EnvironmentRepository;
import com.wso2.superapimanager.repository.SyncLogRepository;
import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
public class SyncService {

    private final Wso2ApimClient apimClient;
    private final ApiInfoRepository apiInfoRepository;
    private final EnvironmentRepository environmentRepository;
    private final SyncLogRepository syncLogRepository;

    public SyncService(Wso2ApimClient apimClient,
                       ApiInfoRepository apiInfoRepository,
                       EnvironmentRepository environmentRepository,
                       SyncLogRepository syncLogRepository) {
        this.apimClient = apimClient;
        this.apiInfoRepository = apiInfoRepository;
        this.environmentRepository = environmentRepository;
        this.syncLogRepository = syncLogRepository;
    }

    public record SyncResult(int total, int upserted, int errors, String message) {}

    @Transactional
    public SyncResult sync(Environment env) {
        logInfo(env, "Starting synchronization for environment: " + env.getName());
        int errors = 0;
        int upserted = 0;

        String token;
        try {
            token = apimClient.obtainAccessToken(env);
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
            logError(env, "Failed to obtain access token: " + msg);
            return new SyncResult(0, 0, 1, msg);
        }

        List<ApiListResponse.ApiSummary> summaries;
        try {
            summaries = apimClient.fetchAllApis(env, token);
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
            logError(env, "Failed to fetch API list: " + msg);
            return new SyncResult(0, 0, 1, "Failed to fetch API list: " + msg);
        }

        logInfo(env, "Found " + summaries.size() + " APIs. Fetching details...");

        for (ApiListResponse.ApiSummary summary : summaries) {
            try {
                ApiDetailResponse detail = apimClient.fetchApiDetail(env, token, summary.getId());
                DeploymentListResponse deployments = apimClient.fetchDeployments(env, token, summary.getId());

                upsertApi(env, summary, detail, deployments);
                upserted++;
            } catch (Exception e) {
                log.warn("Error syncing API {}: {}", summary.getId(), e.getMessage());
                logWarn(env, "Error syncing API " + summary.getName() + " v" + summary.getVersion() + ": " + e.getMessage());
                errors++;
            }
        }

        env.setLastSyncAt(LocalDateTime.now());
        environmentRepository.save(env);

        String msg = "Sync complete. Total: " + summaries.size() + ", Synced: " + upserted + ", Errors: " + errors;
        logInfo(env, msg);
        return new SyncResult(summaries.size(), upserted, errors, msg);
    }

    private void upsertApi(Environment env, ApiListResponse.ApiSummary summary,
                           ApiDetailResponse detail, DeploymentListResponse deployments) {
        Optional<ApiInfo> existing = apiInfoRepository.findByApimIdAndEnvironment(summary.getId(), env);
        ApiInfo apiInfo = existing.orElse(new ApiInfo());

        apiInfo.setApimId(summary.getId());
        apiInfo.setName(summary.getName());
        apiInfo.setVersion(summary.getVersion());
        apiInfo.setContext(summary.getContext());
        apiInfo.setLifeCycleStatus(summary.getLifeCycleStatus());
        apiInfo.setEnvironment(env);
        apiInfo.setSyncedAt(LocalDateTime.now());

        if (detail != null) {
            apiInfo.setProductionEndpoint(apimClient.extractProductionEndpoint(detail));
            // Prefer detail-level throttling (API-level rate limiting tier); fallback to summary
            String throttle = detail.getApiThrottlingPolicy() != null ? detail.getApiThrottlingPolicy()
                    : detail.getThrottlingPolicy() != null ? detail.getThrottlingPolicy()
                    : summary.getThrottlingPolicy();
            apiInfo.setThrottlingPolicy(throttle);
        } else {
            apiInfo.setThrottlingPolicy(summary.getThrottlingPolicy());
        }

        if (apiInfo.getDeployments() != null) {
            apiInfo.getDeployments().clear();
        } else {
            apiInfo.setDeployments(new ArrayList<>());
        }

        if (deployments != null && deployments.getList() != null) {
            for (DeploymentListResponse.DeploymentEntry dep : deployments.getList()) {
                GatewayDeployment gd = new GatewayDeployment();
                gd.setGatewayName(dep.getName());
                gd.setGatewayType(dep.getGatewayType());
                gd.setDisplayOnDevportal(dep.getDisplayOnDevportal());
                gd.setApiInfo(apiInfo);
                apiInfo.getDeployments().add(gd);
            }
        }

        apiInfoRepository.save(apiInfo);
    }

    private void logInfo(Environment env, String message) {
        SyncLog l = new SyncLog();
        l.setEnvironment(env);
        l.setLevel("INFO");
        l.setMessage(message);
        syncLogRepository.save(l);
    }

    private void logWarn(Environment env, String message) {
        SyncLog l = new SyncLog();
        l.setEnvironment(env);
        l.setLevel("WARN");
        l.setMessage(message);
        syncLogRepository.save(l);
    }

    private void logError(Environment env, String message) {
        SyncLog l = new SyncLog();
        l.setEnvironment(env);
        l.setLevel("ERROR");
        l.setMessage(message);
        syncLogRepository.save(l);
    }
}
