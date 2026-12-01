# Blender MCP local

Installation du 21 novembre 2026, pour utiliser Codex avec Blender directement.

- Blender 5.3 : `C:/Program Files/Blender Foundation/Blender 5.3/blender.exe`.
- Extension officielle Blender Lab MCP 1.0.3, fournie par l’utilisateur dans Downloads, installée et activée dans les préférences Blender.
- Serveur officiel : https://projects.blender.org/lab/blender_mcp, commit `dbbf836ad4b1025f14a2b3b504c43903f39e0b04`, sous `.tools/blender-mcp-official/`.
- Dépendances isolées sous `.tools/blender-mcp-deps/`. Les sources officielles sont utilisées directement.
- Serveur Codex global `blender`, transport stdio, lancé par `tools/lba3/blender/mcp-server.py` avec le Python local du projet.
- Liaison à Blender : `localhost:9876`. Ne lancer qu’une session Blender MCP sur ce port.

## Utilisation

1. Ouvrir `Lancer-Blender-MCP.cmd` à la racine du projet. Il autorise le réseau pour ce lancement Blender, nécessaire à l’extension pour la connexion locale.
2. Relancer Codex pour charger la nouvelle configuration MCP.
3. Demander à Codex d’inspecter la scène avec les outils Blender MCP avant de la modifier.

Si Blender ne démarre pas le serveur automatiquement : Préférences → Extensions / Add-ons → MCP → démarrer le serveur. Garder l’adresse localhost et le port 9876.

Test reproductible, Blender étant ouvert et le serveur actif :

```powershell
.tools/python/tools/python.exe tools/lba3/blender/test-mcp.py
```

Ce test initialise un vrai client MCP stdio, liste les outils et interroge la version, le fichier ouvert et les objets via `execute_blender_code`. Il ne modifie pas la scène.

Cette installation n’implique aucune validation artistique ou gameplay de la grotte. Les commandes de fabrication, collisions, animations et exports doivent encore être réalisées et inspectées séparément.
