package com.wso2.superapimanager.model;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "proxy_settings")
public class ProxySettings {

    @Id
    private Long id = 1L;

    private boolean enabled = false;
    private String host;
    private Integer port;
    private String username;
    private String password;
    private String noProxy;
}
