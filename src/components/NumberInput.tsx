import {useState,type InputHTMLAttributes} from 'react';
import {blankZero} from '../utils/numberInput.ts';

/** Blank zero-valued fields until the user enters a value. Keep underlying
 * numeric state untouched; preserve an actively typed zero or decimal. */
export function NumberInput({value,defaultValue,onChange,onBlur,...props}:Omit<InputHTMLAttributes<HTMLInputElement>,'type'>){
 const [typed,setTyped]=useState<string|null>(null);
 const display=typed!==null&&value!==undefined&&Number(typed)===Number(value)?typed:blankZero(value);
 return <input {...props} type="number" {...(value!==undefined?{value:display}:{defaultValue:blankZero(defaultValue)})}
  onChange={e=>{setTyped(e.target.value);onChange?.(e);}}
  onBlur={e=>{setTyped(null);onBlur?.(e);}}/>;
}
