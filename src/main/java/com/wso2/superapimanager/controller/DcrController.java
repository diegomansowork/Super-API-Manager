package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.client.dto.DcrRequest;
import com.wso2.superapimanager.client.dto.DcrResponse;
import com.wso2.superapimanager.service.DcrService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/dcr")
public class DcrController {

    private final DcrService dcrService;

    public DcrController(DcrService dcrService) {
        this.dcrService = dcrService;
    }

    @PostMapping("/register")
    public DcrResponse register(@RequestBody DcrRequest req) {
        return dcrService.register(req);
    }
}
