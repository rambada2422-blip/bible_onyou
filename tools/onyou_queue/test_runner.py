"""Offline scheduler regressions. Fixtures below do not call subscription services."""
import json
import os
import subprocess
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import providers
import runner


class QueueTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.work = self.folder/'work'
        self.work.mkdir()
        subprocess.run(['git','init','-q',str(self.work)],check=True)
        subprocess.run(['git','-c','user.name=Fixture','-c','user.email=test@example.invalid',
                        'commit','--allow-empty','-qm','fixture'],cwd=self.work,check=True)
        self.card = {'id':'sample','title':'인수인계','job':'pdf','services':['claude','antigravity'],'prompt':'작업을 이어가세요.'}
        self.store = runner.Store(self.folder)
        self.store.register([self.card])
        save_result = patch.object(runner,'preserve_result')
        save_result.start()
        self.addCleanup(save_result.stop)

    def test_external_genesis_claim_leaves_subscription_free(self):
        import followup
        notice='**▶ 담당 중 (클라우드)** `genesis-rehearsal-59-60`~`65-66`을 순서대로 담당한다.'
        self.assertEqual({pair for job,pair in followup.EPISODES.items() if followup.claimed(job,notice)},
                         {(59,60),(61,62),(63,64),(65,66)})
        self.assertTrue(followup.claimed('genesis-rehearsal-01-02','▶ 담당 중 · E01_E02.md'))
        self.assertFalse(followup.claimed('genesis-rehearsal-05-06','▶ 담당 중 · E01_E02.md'))
        self.assertFalse(followup.claimed('david-observe-pasture',notice))
        self.assertFalse(followup.claimed('genesis-rehearsal-61-62','완료\n'+notice))
        self.assertFalse(followup.claimed('genesis-rehearsal-61-62','▶ 담당 중 · genesis-rehearsal-59-60'))
        card=next(c for c in runner.catalogue() if c['id']=='genesis-rehearsal-59-60')
        self.store.register([card])
        with patch.object(runner,'git',side_effect=['',notice]), patch.object(runner,'checkout',side_effect=AssertionError('duplicate')):
            runner.guarded(self.store,card,'claude')
        states,services=self.store.snapshot()
        self.assertEqual(states[card['id']]['phase'],'todo')
        self.assertGreater(states[card['id']]['due'],time.time())
        self.assertEqual(services['claude']['due'],0)

    def test_continuations_follow_their_own_team_and_verify_early_episode_numbers(self):
        import followup
        cards = {card['id']: card for card in runner.catalogue()}
        for service, ids in (
                ('claude', ['genesis-rehearsal-65-66', 'genesis-rehearsal-01-02',
                            'genesis-rehearsal-05-06', 'genesis-rehearsal-16-17',
                            'genesis-rehearsal-11-12', 'genesis-rehearsal-18-19', 'genesis-rehearsal-49-50']),
                ('antigravity', ['david-observe-table', 'david-observe-robe',
                                 'david-observe-hebron', 'david-observe-well', 'david-observe-brook',
                                 'david-observe-film', 'david-observe-light'])):
            for parent, ident in zip(ids, ids[1:]):
                self.assertEqual(cards[ident]['after'], [parent])
                self.assertEqual(cards[ident]['services'], [service])
        job = 'genesis-rehearsal-01-02'
        path, = followup.files(job)
        sheet = self.work/path
        sheet.parent.mkdir(parents=True)
        source = self.work/'docs/창세기/본편'
        source.mkdir()
        for episode in ('01','02'):
            (source/f'E{episode}.md').write_text('# 원고 (창세기 1:1)', encoding='utf-8')
        text = '별도 검증 · 목회자\n## E01\n직행 우회 칸 일지 창 1:1\n## E02\n직행 우회 칸 일지 창 1:14'
        sheet.write_text(text, encoding='utf-8')
        self.assertIn('기재 확인', followup.verify(job, self.work, None, None))
        sheet.write_text(text.replace('우회',''), encoding='utf-8')
        with self.assertRaises(ValueError):
            followup.verify(job, self.work, None, None)

    def test_brief_revision_keeps_progress_and_ignores_an_older_catalogue(self):
        self.store.change(self.card['id'], 'claude', 'todo', '구독 대기')
        before = self.store.snapshot()
        updated = dict(self.card, revision=2, prompt='가족 카드 뒤 선택')
        self.store.register([updated])
        self.store.register([self.card])
        self.assertEqual(self.store.backlog(), [updated])
        self.assertEqual(self.store.snapshot(), before)
        with self.assertRaisesRegex(ValueError, '새 ID'):
            self.store.register([dict(updated, revision=3, services=['antigravity'])])
        self.assertEqual(self.store.backlog(), [updated])

    def test_frog_cards_are_independent_and_need_provider_deliverables(self):
        cards = {card['id']: card for card in runner.catalogue()}
        for job, owner in [('frog-court-witness','claude'), ('frog-landing-effects','antigravity')]:
            self.assertEqual(cards[job]['services'], [owner])
            self.assertTrue(cards[job]['branch'].startswith(owner+'/'))
            self.assertFalse(cards[job].get('after'))
            outputs = runner.jobs.EXODUS_FILES[job]
            self.assertEqual(len(outputs), 3)
            with self.assertRaisesRegex(ValueError, '제출 대기'):
                runner.jobs.verify(job, self.work, self.folder)
            for name in outputs:
                dest=self.work/name
                dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_text('fixture',encoding='utf-8')
            with patch.object(runner.jobs,'run',side_effect=ValueError('독립 조작 실패')) as check:
                with self.assertRaisesRegex(ValueError, '독립 조작 실패'):
                    runner.jobs.verify(job, self.work, self.folder)
                self.assertEqual(Path(check.call_args.args[0][1]).name, 'frog-check.cjs')

    def test_fieldwork_requires_a_child_board_and_a_facilitator_board(self):
        import followup
        job = 'genesis-rehearsal-11-12'
        path, = followup.files(job)
        sheet = self.work/path
        sheet.parent.mkdir(parents=True)
        sources = self.work/'docs/창세기/본편'
        sources.mkdir()
        sections = []
        for episode, chapter in [('11', 6), ('12', 7)]:
            (sources/f'E{episode}.md').write_text(f'# 원고 (창세기 {chapter}:1)', encoding='utf-8')
            sections.append(f'## E{episode}\n직행 우회 칸 일지 창 {chapter}:1')
        base = '별도 검증 · 목회자\n'+'\n'.join(sections)
        for one in ('아이 판','진행자 판'):
            sheet.write_text(base+'\n'+one, encoding='utf-8')
            with self.assertRaisesRegex(ValueError, '아이 판과 진행자 판'):
                followup.verify(job, self.work, None, None)
        sheet.write_text(base+'\n아이 판\n진행자 판', encoding='utf-8')
        self.assertIn('기재 확인', followup.verify(job, self.work, None, None))

    def test_remote_catalogue_keeps_prior_cards_when_last_collection_is_unavailable(self):
        cards = runner.catalogue()
        previous = {card['id'] for card in cards if card['id'] != 'sample'}
        newest = json.loads((runner.HERE/runner.CARD_FILES[-1]).read_text(encoding='utf-8'))
        def remote(_cwd, action, *args):
            if action == 'fetch':
                return ''
            name = args[-1].split('/')[-1]
            if name == runner.CARD_FILES[-1]:
                raise ValueError('unavailable')
            return (runner.HERE/name).read_text(encoding='utf-8')
        with patch.object(runner,'git',side_effect=remote):
            runner.refresh_backlog(self.store)
        registered = {card['id'] for card in self.store.backlog()} - {'sample'}
        self.assertEqual(registered, previous - {card['id'] for card in newest})

    def test_partial_work_handoff_and_restart(self):
        partial = self.work/'first.txt'
        final = self.work/'second.txt'
        def invoke(args,**kwargs):
            if args[0]=='git':
                return real_run(args,**kwargs)
            if args[0]=='claude':
                partial.write_text('working')
                return subprocess.CompletedProcess(args,1,'{"error":"quota exceeded","retry_after":30}','')
            self.assertTrue(partial.exists())
            self.assertIn('first.txt',args[-1])
            final.write_text('finished')
            return subprocess.CompletedProcess(args,0,'{"status":"success"}','')
        def verify(*_):
            if not final.exists():
                raise ValueError('not complete')
            return 'verified'
        real_run = subprocess.run
        with patch.object(runner,'checkout',return_value=self.work), patch.object(runner.jobs,'verify',side_effect=verify), \
             patch.object(providers,'command',side_effect=lambda svc,*_:([svc],{})), patch.object(subprocess,'run',side_effect=invoke):
            runner.guarded(self.store,self.card,'claude')
            reopened = runner.Store(self.folder)
            states,services = reopened.snapshot()
            self.assertGreater(services['claude']['due'],time.time()+28)
            self.assertEqual(runner.select([self.card],states,services,{},time.time()),[(self.card,'antigravity')])
            runner.guarded(reopened,self.card,'antigravity')
            runner.guarded(reopened,self.card,'claude')
            states,services = reopened.snapshot()
            self.assertEqual(states['sample']['phase'],'done')
            self.assertEqual(runner.select([self.card],states,services,{},time.time()+36000),[])

    def test_both_wait_and_due_resume(self):
        now = time.time()
        with self.store.db() as db:
            db.execute('UPDATE services SET due=? WHERE name != ?', (now+100,'local'))
        state,svcs = runner.Store(self.folder).snapshot()
        self.assertFalse(runner.select([self.card],state,svcs,{},now))
        self.assertEqual(runner.select([self.card],state,svcs,{},now+101)[0][1],'claude')
        with self.assertRaises(providers.Waiting) as err:
            providers.interpret(1,'','network error',2)
        self.assertEqual((err.exception.kind,err.exception.delay),('transient',30))
        with self.assertRaises(providers.Waiting) as err:
            providers.interpret(1,'{"error":{"status":"RESOURCE_EXHAUSTED","details":[{"retryDelay":"91s"}]}}','',1)
        self.assertEqual((err.exception.kind,err.exception.delay),('quota',92))

    def test_verified_phase_is_recovered_without_model(self):
        self.store.change('sample','claude','verify')
        with patch.object(runner,'checkout',return_value=self.work),patch.object(runner.jobs,'verify',return_value='ok'), \
             patch.object(providers,'command',side_effect=AssertionError('duplicate call')):
            runner.guarded(runner.Store(self.folder),self.card,'claude')
        self.assertEqual(self.store.snapshot()[0]['sample']['phase'],'done')

    def test_failed_check_blocks_dependents_and_holds_lock(self):
        self.store.change('sample','claude','verify')
        with patch.object(runner,'checkout',return_value=self.work),patch.object(runner.jobs,'verify',side_effect=ValueError('bad')):
            runner.guarded(self.store,self.card,'claude')
        states,svcs=self.store.snapshot()
        self.assertNotEqual(states['sample']['phase'],'done')
        downstream = dict(self.card, id='second',after=['sample'])
        self.store.register([downstream])
        states,svcs=self.store.snapshot()
        self.assertEqual(runner.select([self.card,downstream],states,svcs,{},time.time()),[])
        with runner.exclusive(self.folder/'sample.lock'):
            with runner.exclusive(self.folder/'sample.lock') as other:
                self.assertIsNone(other)

    def test_unmetered_transport_only(self):
        with patch.dict(os.environ,{'ANTHROPIC_API_KEY':'mock','AGY_ADC_AUTH':'true','GOOGLE_APPLICATION_CREDENTIALS':'mock'}):
            env=providers.safe_env()
            self.assertFalse({'ANTHROPIC_API_KEY','AGY_ADC_AUTH','GOOGLE_APPLICATION_CREDENTIALS'} & env.keys())
        with patch('shutil.which',return_value='agy'),patch.object(providers,'read_settings',return_value={'useG1Credits':True,'auth':{'type':'oauth-personal'}}):
            with self.assertRaises(providers.Waiting):
                providers.command('antigravity',{'antigravity'},self.work)
        with patch('shutil.which',return_value='claude'),patch.object(subprocess,'run',return_value=subprocess.CompletedProcess([],0,'{"loggedIn":true,"authMethod":"api_key"}','')):
            with self.assertRaises(providers.Waiting):
                providers.command('claude',{'claude'},self.work)
        providers.interpret(0,json.dumps({'result':'quota reached in a test'}),'',1)

    def test_personal_settings_preserve_other_keys_and_reject_cloud(self):
        with patch.object(Path,'home',return_value=self.folder):
            path=self.folder/'.gemini/antigravity-cli/settings.json'
            path.parent.mkdir(parents=True)
            path.write_text('{"colorScheme":"light","useG1Credits":true}')
            providers.configure_personal_antigravity()
            self.assertEqual(json.loads(path.read_text()),{'colorScheme':'light','useG1Credits':False,'auth':{'type':'oauth-personal'}})
            path.write_text('{"auth":{"type":"oauth-business"}}')
            with self.assertRaises(providers.Waiting):
                providers.configure_personal_antigravity()
            self.assertIn('oauth-business',path.read_text())

if __name__ == '__main__':
    unittest.main()
