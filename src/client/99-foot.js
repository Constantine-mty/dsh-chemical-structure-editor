    // Render tests drive the components and pure helpers without a browser.
    if (globalThis.__CSE_TEST__) {
      globalThis.__CSE_TEST__.components = {
        EditorPage,
        StructureCanvas,
        StructureSvg,
        ThumbSvg,
        RailGlyph,
        Toolbar,
        PropertiesTab,
        StructureTab,
        LibraryTab,
      };
      globalThis.__CSE_TEST__.styles = STYLES;
      globalThis.__CSE_TEST__.dictionary = DICT;
      globalThis.__CSE_TEST__.panelId = PANEL_ID;
      globalThis.__CSE_TEST__.setLocale = setLocale;
      globalThis.__CSE_TEST__.t = t;
      globalThis.__CSE_TEST__.scene = structureScene;
      globalThis.__CSE_TEST__.parseAny = parseAny;
      globalThis.__CSE_TEST__.stampRing = stampRing;
      globalThis.__CSE_TEST__.exampleMolecule = exampleMolecule;
      globalThis.__CSE_TEST__.ringTemplate = ringTemplate;
      globalThis.__CSE_TEST__.moleculeSvg = moleculeSvg;
      globalThis.__CSE_TEST__.fitView = fitView;
      globalThis.__CSE_TEST__.agentPrompt = agentPrompt;
      globalThis.__CSE_TEST__.moleculeStats = moleculeStats;
      globalThis.__CSE_TEST__.hitTestMolecule = hitTestMolecule;
      globalThis.__CSE_TEST__.snapNewAtom = snapNewAtom;
      globalThis.__CSE_TEST__.projectPoint = projectPoint;
      globalThis.__CSE_TEST__.unprojectPoint = unprojectPoint;
      globalThis.__CSE_TEST__.zoomView = zoomView;
      globalThis.__CSE_TEST__.sanitizeMolecule = sanitizeMolecule;
      globalThis.__CSE_TEST__.EXAMPLES = EXAMPLES;
      globalThis.__CSE_TEST__.crowdingScore = crowdingScore;
    }

    return { inject: ['slots', 'locale'], apply };
  },
});
