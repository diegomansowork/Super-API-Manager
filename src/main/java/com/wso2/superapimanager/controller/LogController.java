package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.model.SyncLog;
import com.wso2.superapimanager.repository.SyncLogRepository;
import com.wso2.superapimanager.service.EnvironmentService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/logs")
public class LogController {

    private final SyncLogRepository syncLogRepository;
    private final EnvironmentService environmentService;

    public LogController(SyncLogRepository syncLogRepository, EnvironmentService environmentService) {
        this.syncLogRepository = syncLogRepository;
        this.environmentService = environmentService;
    }

    @GetMapping
    public Page<SyncLog> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size,
            @RequestParam(required = false) Long environmentId) {

        if (environmentId != null) {
            return syncLogRepository.findByEnvironmentOrderByTimestampDesc(
                    environmentService.findById(environmentId),
                    PageRequest.of(page, size));
        }
        return syncLogRepository.findAllByOrderByTimestampDesc(PageRequest.of(page, size));
    }
}
