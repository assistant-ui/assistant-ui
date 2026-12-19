// Browser page translation (Chrome, Edge) swaps text nodes React rendered for
// <font> wrappers. React then removes or inserts relative to a node that has
// left its parent, and the DOM throws NotFoundError, which unmounts the page.
// The root layout inlines this classic script in <head>, ahead of React, so
// those two calls skip the stale node instead of throwing.
// https://github.com/facebook/react/issues/11538#issuecomment-417504600
export const translatedDomGuardScript = `(function(){
if(typeof Node!=="function"||!Node.prototype)return;
var removeChild=Node.prototype.removeChild;
Node.prototype.removeChild=function(child){
if(child.parentNode!==this){
console.error("Cannot remove a child from a different parent",child,this);
return child;
}
return removeChild.apply(this,arguments);
};
var insertBefore=Node.prototype.insertBefore;
Node.prototype.insertBefore=function(newNode,referenceNode){
if(referenceNode&&referenceNode.parentNode!==this){
console.error("Cannot insert before a reference node from a different parent",referenceNode,this);
return newNode;
}
return insertBefore.apply(this,arguments);
};
})();`;
