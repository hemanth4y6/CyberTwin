// @vitest-environment jsdom
import {it,expect,vi,beforeEach,afterEach} from 'vitest'
import {render,screen,cleanup,waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {api} from '../src/services/api'
import {useWorkspace,WorkspaceContext} from '../src/hooks/useWorkspace'
import {csv,report} from '../src/services/exports'
import {defaults,contribution,severity} from '../src/models'
import {Simulator} from '../src/pages/Simulator'
import {Optimiser} from '../src/pages/Optimiser'
import {Policies} from '../src/pages/Policies'
import {Dialogs} from '../src/components/Dialogs'
import demo from '../../datasets/demo.json'
import data from './result.json'

function Harness({Page}:{Page:typeof Simulator}){
 const {workspace}=useWorkspace()
 if(!workspace)return null
 return <WorkspaceContext.Provider value={workspace}><Page/><Dialogs/></WorkspaceContext.Provider>
}
beforeEach(()=>{
 window.scrollTo=()=>{}
 HTMLDialogElement.prototype.showModal=function(){this.open=true}
 vi.spyOn(api,'scenarios').mockResolvedValue([demo])
 vi.spyOn(api,'benchmark').mockResolvedValue({sizes:[],python:'3',ortools:'9'})
 vi.spyOn(api,'evaluate').mockResolvedValue(data)
})
afterEach(()=>{cleanup();vi.restoreAllMocks()})
it('applies the budget, count goal and optional workflow constraint together',async()=>{
 const u=userEvent.setup()
 render(<Harness Page={Optimiser}/>)
 const input=await screen.findByRole('spinbutton')
 await u.clear(input);await u.type(input,'4000')
 await u.selectOptions(screen.getByRole('combobox'),'count')
 await u.click(screen.getByRole('checkbox'))
 await u.click(screen.getByText('Run optimiser'))
 expect(api.evaluate).toHaveBeenLastCalledWith({...defaults(demo),budget:4000,objective:'count',protect:true})
})
it('changes mandatory permissions through the policy dialog',async()=>{
 const u=userEvent.setup()
 render(<Harness Page={Policies}/>)
 await u.click(await screen.findByLabelText('Edit V01'))
 await u.click(screen.getByRole('checkbox'))
 await u.click(screen.getByText('Update priority'))
 await waitFor(()=>expect(api.evaluate).toHaveBeenLastCalledWith({...defaults(demo),weights:{V01:8},required:['V01']}))
})
it('sends a manual change and explains the interrupted task',async()=>{
 const u=userEvent.setup()
 render(<Harness Page={Simulator}/>)
 await u.click(await screen.findByRole('checkbox',{name:/Broad payroll reset/}))
 expect(api.evaluate).toHaveBeenLastCalledWith({...defaults(demo),plan:['D']})
 expect(screen.getByText(/Required tasks blocked/).textContent).toContain('Release payroll')
})
it('exports workflow warnings and the permission matrix',()=>{
 const output=report(demo,{...defaults(demo),plan:['D']},data,'manual')
 expect(output).toContain('Required tasks blocked · Release payroll')
 expect(output).toContain('Access matrix')
 expect(output).toContain('Interrupted')
})
it('includes the selected controls and method comparison',()=>{
 expect(report(demo,defaults(demo),data,'solver')).toContain('Limit intern report editing')
 expect(csv(data)).toContain('solver,6000,8,1,0,0,true,Optimal')
})
it('does not double count overlapping benefits',()=>{
 expect(contribution('A',['A','E'],demo,defaults(demo))).toContain('0 additional violations')
})
it('matches all severity boundaries',()=>{
 expect([1,4,5,7,8,9,10,100].map(severity)).toEqual([3,3,2,2,1,1,0,0])
})
