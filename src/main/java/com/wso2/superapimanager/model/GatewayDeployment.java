package com.wso2.superapimanager.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "gateway_deployments")
public class GatewayDeployment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Gateway environment name, e.g. "Default", "Production GW" */
    @Column(nullable = false)
    private String gatewayName;

    /** Gateway type: Regular, APK */
    private String gatewayType;

    private String displayOnDevportal;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "api_info_id", nullable = false)
    private ApiInfo apiInfo;
}
