import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {benchmarkSettings,cameraOptions,cinematicAudioKey,cinematicDatabase} from '../../forest-cinematic-preview/settings.ts';

const source = path => readFileSync(new URL(path,import.meta.url),'utf8');

test('benchmark camera presets stay in bounded 2D zoom and retain a clean low-quality profile',()=>{
 assert.deepEqual(benchmarkSettings(''),{zoom:1.52,tier:256,lighting:true});
 assert.deepEqual(benchmarkSettings('?camera=wide&quality=low'),{zoom:1.3,tier:256,lighting:false});
 assert.deepEqual(benchmarkSettings('?camera=close&tier=384'),{zoom:1.7,tier:384,lighting:true});
 assert.deepEqual(benchmarkSettings('?camera=constructor&tier=4000'),{zoom:1.52,tier:256,lighting:true});
 assert.equal(Object.values(cameraOptions).length,3);
});

test('production entries do not import the cinematic scene, which isolates the save and audio namespaces',()=>{
 assert.notEqual(cinematicDatabase,'three-realms-forest-v3-alpha');
 assert.notEqual(cinematicAudioKey,'three-realms:forest-alpha-audio:v1');
 assert.doesNotMatch(source('../../forest-preview/main.ts'),/cinematic/);
 assert.doesNotMatch(source('../../forest-v3-preview/main.ts'),/cinematic/);
 assert.match(source('../../forest-cinematic-preview/main.ts'),/database: cinematicDatabase, audioKey: cinematicAudioKey/);
 assert.match(source('../../vite.config.ts'),/forestCinematicPreview/);
});
