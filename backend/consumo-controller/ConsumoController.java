
package br.com.monitoramento.controller;

import com.google.cloud.firestore.Firestore;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class FirebaseController {

    private final Firestore firestore;

    public FirebaseController(Firestore firestore) {
        this.firestore = firestore;
    }

    @GetMapping("/api/firebase/status")
    public Map<String, String> verificarConexao() {

        try {
            firestore.listCollections();

            return Map.of(
                "status", "conectado",
                "mensagem", "Firebase conectado com sucesso!"
            );

        } catch (Exception e) {

            throw new RuntimeException(
                "Erro ao acessar o Firebase.", e
            );
        }
    }
}
