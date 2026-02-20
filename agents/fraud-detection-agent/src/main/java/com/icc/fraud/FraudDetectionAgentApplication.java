package com.icc.fraud;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class FraudDetectionAgentApplication {
    public static void main(String[] args) {
        SpringApplication.run(FraudDetectionAgentApplication.class, args);
    }
}
