import * as THREE from 'three';

import IslandLayout from './IslandLayout';
import IslandPhysics from './IslandPhysics';
import { createBoundingBox } from '../../../utils/rendering';
import { loadLUTTexture } from '../../../utils/lut';
import islandsInfo from './data/islands';
import { getCommonResource, getPalette, getIsland, getIslandObjects } from '../../../resources';
import islandSceneMapping from './data/sceneMapping';
import Game from '../../Game';
import Scene from '../../Scene';
import { Time } from '../../../datatypes';
import IslandShadows from './IslandShadows';
import { loadEnvironmentComponents } from './environment';
import { loadGeometries } from './geometries';
import { loadPickingPlanes } from './preview';
import { getParams } from '../../../params';
import { LBA2GameFlags } from '../../data/gameFlags';
import environments from './data/environments';
import { dressHaciendaExterior, HACIENDA_EXTERIOR_PROPS, HACIENDA_ISLAND, makeHaciendaILE } from '../../lba3/nativeCave/exterior';
import { dressHaciendaRoom } from '../../lba3/nativeCave/decor';

const textureLoader = new THREE.TextureLoader();

const islandsCache = {
    regular: new Map<string, Island>(),
    editor: new Map<string, Island>(),
    preview: new Map<string, Island>()
};

interface IslandData {
    name: string;
    ress: any;
    palette: any;
    ile: any;
    obl: any;
    ambience: any;
    lutTexture: THREE.DataTexture;
    smokeTexture: THREE.Texture;
}

export interface IslandOptions {
    cache: 'none' |'regular' | 'editor' | 'preview';
    preview: boolean;
    editor: boolean;
    flags?: any[];
}

interface IslandComponent {
    update: (game: Game, scene: Scene, time: Time) => void;
    threeObject?: THREE.Object3D;
}

export default class Island {
    readonly name: string;
    readonly threeObject: THREE.Object3D;
    readonly physics: IslandPhysics;
    readonly props: any;
    readonly sections: any;
    private components: IslandComponent[] = [];

    static async load(game: Game, sceneData: any): Promise<Island> {
        if (sceneData.haciendaExterior) {
            const base = await Island.loadData('CITABAU', sceneData.ambience);
            const island = new Island({...base, name:HACIENDA_ISLAND, ile:makeHaciendaILE(base.ile, base.palette), obl:{length:0}},
                {cache:'none', preview:false, editor:false});
            await dressHaciendaRoom(island.threeObject, [...HACIENDA_EXTERIOR_PROPS], false);
            return island;
        }
        let name = islandSceneMapping[sceneData.index].island;
        if (!game.prologue.enabled && game.getState().flags.quest[LBA2GameFlags.CHAPTER] < 2 && name === 'CITABAU') {
            name = 'CITADEL';
        }
        return Island.loadWithCache(name, sceneData.ambience, {
            cache: 'none',
            preview: false,
            editor: false,
            flags: game.getState().flags.quest,
        });
    }

    static async loadForEditor(name: string, ambience: any): Promise<Island> {
        return Island.loadWithCache(name, ambience, {
            cache: 'editor',
            preview: false,
            editor: true,
        });
    }

    static async loadForPreview(name: string, ambience: any): Promise<Island> {
        return Island.loadWithCache(name, ambience, {
            cache: 'preview',
            preview: true,
            editor: false,
        });
    }

    private static async loadWithCache(
        name: string,
        ambience: any,
        options: IslandOptions
    ): Promise<Island> {
        if (options.cache !== 'none' && islandsCache[options.cache].has(name)) {
            return islandsCache[options.cache].get(name);
        }
        const data = await Island.loadData(name, ambience);
        const island = new Island(data, options);
        if (options.cache !== 'none') {
            islandsCache[options.cache].set(name, island);
        }
        return island;
    }

    private static async loadData(name, ambience): Promise<IslandData> {
        const [ress, palette, ile, obl, lutTexture, smokeTexture] = await Promise.all([
            getCommonResource(),
            getPalette(),
            getIsland(name),
            getIslandObjects(name),
            loadLUTTexture(),
            textureLoader.loadAsync('images/smoke.png')
        ]);
        return {
            name,
            ress,
            palette,
            ile,
            obl,
            ambience,
            lutTexture,
            smokeTexture
        };
    }

    private constructor(data: IslandData, options: IslandOptions) {
        this.name = data.name;
        this.props = data.name === HACIENDA_ISLAND
            ? {...islandsInfo.CITABAU, envInfo:environments.TWINSUN_SUNNY}
            : islandsInfo[data.name];
        this.threeObject = new THREE.Object3D();
        this.threeObject.name = `island_${data.name}`;
        this.threeObject.matrixAutoUpdate = false;
        const layout = new IslandLayout(data.ile, options);

        const geomInfo = loadGeometries(this.threeObject, this.props, data, layout);
        if (data.name === HACIENDA_ISLAND) {
            const gate = dressHaciendaExterior(this.threeObject, layout.groundSections[0],
                data.ile.getEntry(1), data.palette);
            const camera = new THREE.Vector3();
            this.components.push({
                update: (_game, scene) => {
                    const hero = scene.actors[0]?.physics.position;
                    if (!hero) return;
                    scene.camera.threeCamera.getWorldPosition(camera);
                    gate.visible = hero.z < 22.5 || hero.z > 30.5 || camera.z > 23.12;
                }
            });
        }

        this.addObjectBoundingBoxes(layout);
        if (options.preview) {
            loadPickingPlanes(this.threeObject, layout);
        }

        this.physics = new IslandPhysics(layout);
        this.components.push(new IslandShadows(geomInfo));
        this.components.push(
            ...loadEnvironmentComponents(
                data,
                this.props.envInfo,
                this.physics,
                layout,
                geomInfo,
                options
            )
        );
        this.addComponentNodes();
        this.sections = layout.groundSections;
    }

    update(game: Game, scene: Scene, time: Time) {
        for (const component of this.components) {
            component.update(game, scene, time);
        }
    }

    private addComponentNodes() {
        for (const component of this.components) {
            if (component.threeObject) {
                this.threeObject.add(component.threeObject);
            }
        }
    }

    private addObjectBoundingBoxes(layout: IslandLayout) {
        const params = getParams();
        if (!params.editor) {
            return;
        }

        const boundingBoxes = new THREE.Object3D();
        boundingBoxes.name = 'BoundingBoxes';
        boundingBoxes.visible = false;
        boundingBoxes.matrixAutoUpdate = false;
        for (const section of layout.groundSections) {
            for (const obj of section.objects) {
                const box = createBoundingBox(obj.boundingBox, new THREE.Vector3(0.9, 0.9, 0.9));
                box.name = `[${section.x},${section.z}]:${obj.index}`;
                if (obj.label) {
                    box.add(obj.label);
                }
                boundingBoxes.add(box);
            }
        }
        this.threeObject.add(boundingBoxes);
    }
}
