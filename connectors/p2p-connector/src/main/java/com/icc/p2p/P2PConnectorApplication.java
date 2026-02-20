package com.icc.p2p;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class P2PConnectorApplication {

    public static void main(String[] args) {
        SpringApplication.run(P2PConnectorApplication.class, args);
    }
}
