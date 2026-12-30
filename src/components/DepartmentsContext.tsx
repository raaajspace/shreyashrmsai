import {createContext,useContext,type ReactNode} from 'react';
import type {EntityRecord} from '../types/employee';
import {type DepartmentRecord,departmentOptions,isAssignableDepartment} from '../utils/departments';
const Context=createContext<{departments:DepartmentRecord[];entities:EntityRecord[]}>({departments:[],entities:[]});
export function DepartmentsProvider({departments,entities,children}:{departments:DepartmentRecord[];entities:EntityRecord[];children:ReactNode}){
 return <Context.Provider value={{departments,entities}}>{children}</Context.Provider>;
}
export function useDepartments(){return useContext(Context);}
export function useDepartmentSelection(){
 const {departments,entities}=useDepartments();
 return {options:(entity?:string)=>departmentOptions(departments,entities,entity),valid:(entity:string,department:string)=>isAssignableDepartment(departments,entities,entity,department)};
}
