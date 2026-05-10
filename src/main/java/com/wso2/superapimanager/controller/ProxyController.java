package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.model.ProxySettings;
import com.wso2.superapimanager.repository.ProxySettingsRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/proxy")
public class ProxyController {

    private final ProxySettingsRepository repo;

    public ProxyController(ProxySettingsRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    public ProxySettings get() {
        return repo.findById(1L).orElseGet(ProxySettings::new);
    }

    @PutMapping
    public ProxySettings save(@RequestBody ProxySettings settings) {
        settings.setId(1L);
        return repo.save(settings);
    }
}
