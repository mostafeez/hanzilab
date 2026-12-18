"use client";
import Icon from "./Icon";
export default function PrintButton() { return <button className="btn" onClick={() => window.print()}><Icon name="printer" size={16} />Print</button>; }
