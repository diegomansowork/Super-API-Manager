package com.wso2.superapimanager.client.dto;

public record DcrRequest(
        String host,
        int port,
        String adminUsername,
        String adminPassword,
        boolean sslVerificationDisabled
) {}
