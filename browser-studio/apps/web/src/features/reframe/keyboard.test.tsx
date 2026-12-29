// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {Pick,Segments} from '@openhiggsfield/ui';
import {useState} from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {chooseLanguage,label,useLanguage} from '../../kit/language.ts';

afterEach(()=>{ cleanup(); chooseLanguage('en'); localStorage.clear(); });
// jsdom hides popovers and cannot open them.
HTMLElement.prototype.showPopover=function(){ this.removeAttribute('popover'); };
const changed=vi.fn();
function Controls(){
  useLanguage();
  const [mode,setMode]=useState('fill');
  const [shape,setShape]=useState('9:16');
  return <>
    <Segments label="Framing" value={mode} onChange={v=>{changed(v);setMode(v);}} options={[['fill','Fill'],['fit','Fit'],['blur','Blur']]}/>
    <Pick label="Shape" value={shape} values={['16:9','9:16','1:1']} onChange={setShape}/>
    <img alt="Extended picture"/>
    <select aria-label="Frames"><option value="1">Check subject</option><option>Cut</option></select>
  </>;
}
const focused=()=>document.activeElement as HTMLElement;

it('moves between segments with arrows, and changes the value only when confirmed',()=>{
  changed.mockClear();
  render(<Controls/>);
  const tabs=screen.getAllByRole('tab');
  expect(tabs.map(tab=>tab.tabIndex)).toEqual([0,-1,-1]);
  tabs[0]!.focus();
  fireEvent.keyDown(focused(),{key:'ArrowRight'});
  expect(focused()).toBe(tabs[1]);
  fireEvent.keyDown(focused(),{key:'End'});
  fireEvent.keyDown(focused(),{key:'ArrowRight'});
  expect(focused()).toBe(tabs[0]);
  expect(changed).not.toHaveBeenCalled();
  fireEvent.keyDown(focused(),{key:'ArrowLeft'});
  fireEvent.click(focused());
  expect(changed).toHaveBeenCalledExactlyOnceWith('blur');
  expect(tabs.map(tab=>tab.tabIndex)).toEqual([-1,-1,0]);
});
it('follows the reading direction in Arabic',async()=>{
  render(<Controls/>);
  chooseLanguage('ar');
  await screen.findByRole('tab',{name:label('Fit','ar')});
  const tabs=screen.getAllByRole('tab');
  tabs[0]!.focus();
  fireEvent.keyDown(focused(),{key:'ArrowLeft'});
  expect(focused()).toBe(tabs[1]);
});
it('opens a list on its current value and returns to the button',()=>{
  render(<Controls/>);
  const button=screen.getByRole('button',{name:'Shape: 9:16'});
  fireEvent.click(button);
  expect(focused().textContent).toBe('9:16');
  fireEvent.keyDown(focused(),{key:'ArrowDown'});
  expect(focused().textContent).toBe('1:1');
  fireEvent.keyDown(focused(),{key:'ArrowDown'});
  expect(focused().textContent).toBe('16:9');
  fireEvent.click(focused());
  expect(focused()).toBe(screen.getByRole('button',{name:'Shape: 16:9'}));
  fireEvent.click(focused());
  fireEvent.keyDown(focused(),{key:'Tab'});
  expect(screen.queryByRole('menu')).toBeNull();
  expect(focused()).toBe(button);
});
it('translates named values, picture descriptions and fixed options, then restores them',async()=>{
  render(<Controls/>);
  chooseLanguage('es');
  expect(await screen.findByRole('button',{name:'Forma: 9:16'})).toBeTruthy();
  expect(screen.getByAltText('Imagen ampliada')).toBeTruthy();
  expect(screen.getByRole('option',{name:'Comprobar el sujeto'})).toBeTruthy();
  // Without a value attribute, changing the text would change what the form submits.
  expect(screen.getByRole('option',{name:'Cut'})).toBeTruthy();
  chooseLanguage('en');
  expect(await screen.findByRole('button',{name:'Shape: 9:16'})).toBeTruthy();
  expect(screen.getByAltText('Extended picture')).toBeTruthy();
});
