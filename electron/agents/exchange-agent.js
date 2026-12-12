
import fs from "node:fs/promises";
import path from "node:path";

const EXCHANGE_DIR = "/Volumes/samsung/IA_TEST";

// Vérifie que le chemin reste dans le dossier d'échange
function getSafePath(folderPath = "") {
  if (typeof folderPath !== "string" || folderPath.includes("\0")) {
    throw new Error("Chemin de dossier invalide.");
  }

  const fullPath = path.resolve(EXCHANGE_DIR, folderPath);
  const relativePath = path.relative(EXCHANGE_DIR, fullPath);

  if (
    relativePath === ".." ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error("Accès interdit en dehors du dossier d'échange.");
  }

  return fullPath;
}

// Créer un dossier, éventuellement dans un autre dossier
export async function createFolder(folderName, parentFolder = "") {
  try {
    if (!folderName || typeof folderName !== "string") {
      throw new Error("Le nom du dossier est obligatoire.");
    }

    const parentPath = getSafePath(parentFolder);
    const folderPath = getSafePath(path.join(parentFolder, folderName));

    await fs.access(parentPath);
    await fs.mkdir(folderPath);

    return {
      success: true,
      message: `Le dossier ${folderName} a été créé.`,
      path: folderPath
    };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

// Lister les dossiers à la racine ou dans un sous-dossier
export async function listFolders(parentFolder = "") {
  try {
    const folderPath = getSafePath(parentFolder);

    const entries = await fs.readdir(folderPath, {
      withFileTypes: true
    });

    const folders = entries
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name);

    return {
      success: true,
      folders,
      count: folders.length,
      parentFolder: parentFolder || "racine"
    };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

// Lister tout le contenu d'un dossier : sous-dossiers et fichiers
export async function listFolderContents(folderPath = "") {
  try {
    const fullPath = getSafePath(folderPath);

    const stat = await fs.stat(fullPath);

    if (!stat.isDirectory()) {
      throw new Error("Le chemin indiqué n'est pas un dossier.");
    }

    // withFileTypes permet également de voir les fichiers cachés.
    const entries = await fs.readdir(fullPath, {
      withFileTypes: true
    });

    const folders = [];
    const files = [];

    for (const entry of entries) {
      if (entry.isDirectory()) {
        folders.push(entry.name);
      } else {
        files.push(entry.name);
      }
    }

    return {
      success: true,
      parentFolder: folderPath || "racine",
      folders,
      files,
      folderCount: folders.length,
      fileCount: files.length,
      totalCount: entries.length,
      empty: entries.length === 0
    };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

// Renommer un dossier
export async function renameFolder(oldName, newName, parentFolder = "") {
  try {
    if (!oldName || !newName) {
      throw new Error("Les deux noms sont obligatoires.");
    }

    const oldPath = getSafePath(path.join(parentFolder, oldName));
    const newPath = getSafePath(path.join(parentFolder, newName));

    const stat = await fs.stat(oldPath);

    if (!stat.isDirectory()) {
      throw new Error("Le dossier source est introuvable.");
    }

    try {
      await fs.access(newPath);
      throw new Error("Un dossier portant ce nom existe déjà.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    await fs.rename(oldPath, newPath);

    return {
      success: true,
      message: `Le dossier ${oldName} a été renommé en ${newName}.`
    };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

// Déplacer un dossier vers un autre dossier ou vers la racine
export async function moveFolder(
  folderName,
  sourceParent = "",
  destinationParent = ""
) {
  try {
    if (!folderName || typeof folderName !== "string") {
      throw new Error("Le nom du dossier à déplacer est obligatoire.");
    }

    if (
      typeof sourceParent !== "string" ||
      typeof destinationParent !== "string"
    ) {
      throw new Error("Le chemin source ou destination est invalide.");
    }

    const sourcePath = getSafePath(
      path.join(sourceParent, folderName)
    );

    const destinationDirectory = getSafePath(destinationParent);

    const destinationPath = getSafePath(
      path.join(destinationParent, folderName)
    );

    // Vérifier que le dossier source existe
    const sourceStat = await fs.stat(sourcePath);

    if (!sourceStat.isDirectory()) {
      throw new Error("Le dossier source n'est pas un dossier valide.");
    }

    // Vérifier que la destination existe et est un dossier
    const destinationStat = await fs.stat(destinationDirectory);

    if (!destinationStat.isDirectory()) {
      throw new Error("Le dossier de destination est invalide.");
    }

    // Empêcher de déplacer un dossier dans lui-même
    // ou dans l'un de ses sous-dossiers
    const relativeDestination = path.relative(
      sourcePath,
      destinationDirectory
    );

    if (
      relativeDestination === "" ||
      (
        relativeDestination !== ".." &&
        !relativeDestination.startsWith(`..${path.sep}`) &&
        !path.isAbsolute(relativeDestination)
      )
    ) {
      throw new Error(
        "Impossible de déplacer un dossier dans lui-même ou dans l'un de ses sous-dossiers."
      );
    }

    // Vérifier qu'aucun élément ne porte déjà ce nom à destination
    try {
      await fs.access(destinationPath);

      throw new Error(
        "Un élément portant déjà ce nom existe dans la destination."
      );

    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

    // Effectuer le déplacement
    await fs.rename(sourcePath, destinationPath);

    return {
      success: true,
      message: `Le dossier ${folderName} a été déplacé avec succès.`,
      source: sourcePath,
      destination: destinationPath
    };

  } catch (error) {
    return {
      success: false,
      message: error.code === "ENOENT"
        ? "Le dossier source ou la destination n'existe pas."
        : error.message
    };
  }
}

// Supprimer uniquement un dossier vide
export async function deleteFolder(folderName, parentFolder = "") {
  try {
    if (!folderName || typeof folderName !== "string") {
      throw new Error("Le nom du dossier est obligatoire.");
    }

    const folderPath = getSafePath(
      path.join(parentFolder, folderName)
    );

    const stat = await fs.stat(folderPath);

    if (!stat.isDirectory()) {
      throw new Error("Le chemin indiqué n'est pas un dossier.");
    }

    // Vérifier le contenu avant de tenter la suppression.
    const contents = await listFolderContents(
      path.join(parentFolder, folderName)
    );

    if (!contents.success) {
      throw new Error(contents.message);
    }

    if (!contents.empty) {
      const remainingItems = [
        ...contents.folders.map(name => `dossier : ${name}`),
        ...contents.files.map(name => `fichier : ${name}`)
      ];

      return {
        success: false,
        message: `Le dossier contient encore ${contents.totalCount} élément(s) : ${remainingItems.join(", ")}. Il n'a pas été supprimé.`,
        contents
      };
    }

    await fs.rmdir(folderPath);

    return {
      success: true,
      message: `Le dossier ${folderName} a été supprimé.`
    };

  } catch (error) {
    return {
      success: false,
      message: error.code === "ENOTEMPTY"
        ? "Le dossier contient encore des éléments. Il n'a pas été supprimé."
        : error.code === "ENOENT"
          ? "Le dossier demandé n'existe pas."
          : error.message
    };
  }
}
